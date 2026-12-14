export interface WorkersAiInput {
  messages: { role: "user"; content: string }[];
}

export interface WorkersAiBinding {
  run(model: string, input: WorkersAiInput): Promise<unknown>;
}

export interface Env {
  AI: WorkersAiBinding;
  ENVIRONMENT?: string;
  WORKERS_AI_MODEL?: string;
  OLLAMA_BASE_URL?: string;
  OLLAMA_MODEL?: string;
  FALLBACK_PROVIDER?: string;
  WORKER_SHARED_SECRET?: string;
  API_BASE_URL?: string;
}
