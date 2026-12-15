import { z } from "zod";
import type { InferenceFailure, InferencePort, InferenceReply } from "@/domains/ai";
import type { Result } from "@/shared/types";

export interface WorkerInferenceConfig {
  baseUrl: string | undefined;
  secret: string | undefined;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

// Calls the worker's POST /infer with the shared secret, the same header the worker cron uses.
export function createWorkerInference({
  baseUrl,
  secret,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  fetchImpl = fetch,
}: WorkerInferenceConfig): InferencePort {
  return {
    async generate(messages, tools) {
      if (!baseUrl || !secret) return { ok: false, error: "failed" };
      try {
        const response = await fetchImpl(new URL(INFER_PATH, baseUrl), {
          method: "POST",
          headers: { "content-type": "application/json", "x-worker-secret": secret },
          body: JSON.stringify({ messages, tools }),
          signal: AbortSignal.timeout(timeoutMs),
        });
        return await readResponse(response);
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

const INFER_PATH = "/infer";
const DEFAULT_TIMEOUT_MS = 30_000;

const toolCallSchema = z.object({ id: z.string(), name: z.string(), arguments: z.string() });

const workerOutputSchema = z.union([
  z.object({ text: z.string() }),
  z.object({ toolCalls: z.array(toolCallSchema).min(1) }),
]);

type WorkerOutput = z.infer<typeof workerOutputSchema>;
