import { z } from "zod";
import type { InferenceFailure, InferencePort, InferenceReply } from "@/domains/ai";
import { createPerf } from "@/infra/perf";
import type { Perf, Result } from "@/shared/types";

export interface WorkerInferenceConfig {
  baseUrl: string | undefined;
  secret: string | undefined;
  perf?: Perf;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

export function createWorkerInference({
  baseUrl,
  secret,
  perf = createPerf({ enabled: false }),
  timeoutMs = DEFAULT_TIMEOUT_MS,
  fetchImpl = fetch,
}: WorkerInferenceConfig): InferencePort {
  return {
    async generate(messages, tools, signal, onDelta) {
      if (!baseUrl || !secret) return { ok: false, error: "failed" };
      try {
        return await perf.measure("worker", async () => {
          const response = await fetchImpl(new URL(onDelta ? INFER_STREAM_PATH : INFER_PATH, baseUrl), {
            method: "POST",
            headers: { "content-type": "application/json", "x-worker-secret": secret, ...requestIdHeader(perf) },
            body: JSON.stringify({ messages, tools }),
            signal: AbortSignal.any([AbortSignal.timeout(timeoutMs), ...(signal ? [signal] : [])]),
          });
          return onDelta ? readStream(response, onDelta) : readResponse(response);
        });
      } catch {
        return { ok: false, error: "unavailable" };
      }
    },
  };
}

async function readResponse(response: Response): Promise<Result<InferenceReply, InferenceFailure>> {
  const failure = failureOfStatus(response);
  if (failure !== null) return failure;
  const parsed = workerOutputSchema.safeParse(await response.json());
  return parsed.success ? { ok: true, value: toReply(parsed.data) } : { ok: false, error: "failed" };
}

async function readStream(
  response: Response,
  onDelta: (text: string) => void,
): Promise<Result<InferenceReply, InferenceFailure>> {
  const failure = failureOfStatus(response);
  if (failure !== null) return failure;
  if (response.body === null) return { ok: false, error: "failed" };
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  let outcome: Result<InferenceReply, InferenceFailure> | null = null;
  const handle = (line: string) => {
    if (line.trim() === "") return;
    const event = streamEventSchema.safeParse(JSON.parse(line));
    if (!event.success) {
      outcome = { ok: false, error: "failed" };
    } else if ("delta" in event.data) {
      onDelta(event.data.delta);
    } else if ("output" in event.data) {
      outcome = { ok: true, value: toReply(event.data.output) };
    } else {
      outcome = { ok: false, error: STREAM_ERRORS[event.data.error] };
    }
  };
  for (let part = await reader.read(); !part.done; part = await reader.read()) {
    buffer += part.value;
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    lines.forEach(handle);
  }
  handle(buffer);
  return outcome ?? { ok: false, error: "failed" };
}

function failureOfStatus(response: Response): Result<InferenceReply, InferenceFailure> | null {
  if (response.status === 429) return { ok: false, error: "quota-exhausted" };
  if (response.status === 503) return { ok: false, error: "unavailable" };
  if (!response.ok) return { ok: false, error: "failed" };
  return null;
}

function toReply(output: WorkerOutput): InferenceReply {
  if ("toolCalls" in output) return { kind: "tool_calls", toolCalls: output.toolCalls };
  return { kind: "text", text: output.text };
}

function requestIdHeader(perf: Perf): Record<string, string> {
  const requestId = perf.requestId();
  return requestId === undefined ? {} : { "x-request-id": requestId };
}

const INFER_PATH = "/infer";
const INFER_STREAM_PATH = "/infer/stream";
const DEFAULT_TIMEOUT_MS = 30_000;

const STREAM_ERRORS: Record<"quota_exhausted" | "unavailable" | "internal_error", InferenceFailure> = {
  quota_exhausted: "quota-exhausted",
  unavailable: "unavailable",
  internal_error: "failed",
};

const toolCallSchema = z.object({ id: z.string(), name: z.string(), arguments: z.string() });

const workerOutputSchema = z.union([
  z.object({ text: z.string() }),
  z.object({ toolCalls: z.array(toolCallSchema).min(1) }),
]);

type WorkerOutput = z.infer<typeof workerOutputSchema>;

const streamEventSchema = z.union([
  z.object({ delta: z.string() }),
  z.object({ output: workerOutputSchema }),
  z.object({ error: z.enum(["quota_exhausted", "unavailable", "internal_error"]) }),
]);
