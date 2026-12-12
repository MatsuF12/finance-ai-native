import { z } from "zod";
import { QuotaExhaustedError, type InferenceProvider, type InferenceResponse, type InferRequest } from "@/domains/ai";
import type { WorkersAiBinding } from "@/shared";

export class WorkersAiProvider implements InferenceProvider {
  private readonly ai: WorkersAiBinding;
  private readonly model: string;

  constructor(ai: WorkersAiBinding, model: string) {
    this.ai = ai;
    this.model = model;
  }

  async generate(request: InferRequest): Promise<InferenceResponse> {
    let output: unknown;
    try {
      output = await this.ai.run(this.model, {
        messages: [{ role: "user", content: request.prompt }],
      });
    } catch (error) {
      if (isQuotaError(error)) throw new QuotaExhaustedError("workers-ai");
      throw error;
    }
    return { text: workersAiOutputSchema.parse(output).choices[0].message.content };
  }
}

function isQuotaError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  return "code" in error && error.code === WORKERS_AI_QUOTA_CODE;
}

const WORKERS_AI_QUOTA_CODE = 3036;

const workersAiOutputSchema = z.object({
  choices: z.tuple([z.object({ message: z.object({ content: z.string() }) })], z.unknown()),
});
