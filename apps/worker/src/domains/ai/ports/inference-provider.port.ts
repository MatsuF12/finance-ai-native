import type { InferRequest, ToolCall } from "@/domains/ai/types/infer-request.types";

export type InferenceResponse = { text: string } | { toolCalls: ToolCall[] };

export interface InferenceProvider {
  generate(request: InferRequest): Promise<InferenceResponse>;
}
