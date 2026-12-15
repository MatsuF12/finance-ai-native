import type { InferRequest, ToolCall } from "@/domains/ai/types/infer-request.types";

// Either the model's text or the tool calls it asks the API to run (FS-19).
export type InferenceResponse = { text: string } | { toolCalls: ToolCall[] };

export interface InferenceProvider {
  generate(request: InferRequest): Promise<InferenceResponse>;
}
