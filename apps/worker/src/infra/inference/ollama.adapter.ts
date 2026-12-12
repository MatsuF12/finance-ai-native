import { z } from "zod";
import type { InferenceProvider, InferenceResponse, InferRequest } from "@/domains/ai";

export class OllamaProvider implements InferenceProvider {
  private readonly baseUrl: string;
  private readonly model: string;

  constructor(baseUrl: string, model: string) {
    this.baseUrl = baseUrl;
    this.model = model;
  }

  async generate(request: InferRequest): Promise<InferenceResponse> {
    const response = await fetch(new URL(GENERATE_PATH, this.baseUrl), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ model: this.model, prompt: request.prompt, stream: false }),
    });
    if (!response.ok) throw new Error(`Ollama returned HTTP ${response.status}`);
    return { text: ollamaOutputSchema.parse(await response.json()).response };
  }
}

const GENERATE_PATH = "/api/generate";

const ollamaOutputSchema = z.object({ response: z.string() });
