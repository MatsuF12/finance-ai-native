export type WorkersAiMessage =
  | { role: "system"; content: string }
  | { role: "user"; content: string }
  | {
      role: "assistant";
      content: string;
      tool_calls: { id: string; type: "function"; function: { name: string; arguments: string } }[];
    }
  | { role: "tool"; tool_call_id: string; name: string; content: string };

export interface WorkersAiTool {
  type: "function";
  function: { name: string; description: string; parameters: Record<string, unknown> };
}

export interface WorkersAiInput {
  messages: WorkersAiMessage[];
  tools?: WorkersAiTool[];
  temperature?: number;
  stream?: boolean;
}

export interface WorkersAiBinding {
  run(model: string, input: WorkersAiInput): Promise<unknown>;
}

export interface Env {
  AI: WorkersAiBinding;
  ENVIRONMENT?: "production" | "development";
  WORKERS_AI_MODEL?: string;
  OLLAMA_BASE_URL?: string;
  OLLAMA_MODEL?: string;
  FALLBACK_PROVIDER?: "workers-ai" | "ollama";
  WORKER_SHARED_SECRET?: string;
  CRON_SECRET?: string;
  API_BASE_URL?: string;
  PERF_LOGS?: string;
}
