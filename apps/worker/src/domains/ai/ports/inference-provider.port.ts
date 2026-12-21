import type { InferRequest, ToolCall } from "@/domains/ai/types/infer-request.types";

export type InferenceResponse = { text: string } | { toolCalls: ToolCall[] };

export interface GenerateOptions {
  signal?: AbortSignal;
  onDelta?: (text: string) => void;
}

export interface InferenceProvider {
  generate(request: InferRequest, options?: GenerateOptions): Promise<InferenceResponse>;
}
