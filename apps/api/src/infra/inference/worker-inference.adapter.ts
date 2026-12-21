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
    async generate(messages, tools) {
      if (!baseUrl || !secret) return { ok: false, error: "failed" };
      try {
        return await perf.measure("worker", async () => {
          const response = await fetchImpl(new URL(INFER_PATH, baseUrl), {
            method: "POST",
            headers: { "content-type": "application/json", "x-worker-secret": secret, ...requestIdHeader(perf) },
            body: JSON.stringify({ messages, tools }),
            signal: AbortSignal.timeout(timeoutMs),
          });
          return readResponse(response);
        });
      } catch {
        return { ok: false, error: "unavailable" };
      }
    },
  };
}

async function readResponse(response: Response): Promise<Result<InferenceReply, InferenceFailure>> {
  if (response.status === 429) return { ok: false, error: "quota-exhausted" };
  if (response.status === 503) return { ok: false, error: "unavailable" };
  if (!response.ok) return { ok: false, error: "failed" };
  const parsed = workerOutputSchema.safeParse(await response.json());
  return parsed.success ? { ok: true, value: toReply(parsed.data) } : { ok: false, error: "failed" };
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
const DEFAULT_TIMEOUT_MS = 30_000;

const toolCallSchema = z.object({ id: z.string(), name: z.string(), arguments: z.string() });

const workerOutputSchema = z.union([
  z.object({ text: z.string() }),
  z.object({ toolCalls: z.array(toolCallSchema).min(1) }),
]);

type WorkerOutput = z.infer<typeof workerOutputSchema>;
