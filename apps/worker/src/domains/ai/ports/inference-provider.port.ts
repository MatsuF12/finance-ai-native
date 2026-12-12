import type { InferRequest } from "@/domains/ai/types/infer-request.types";

export interface InferenceResponse {
  text: string;
}

export interface InferenceProvider {
  generate(request: InferRequest): Promise<InferenceResponse>;
}
