import { QuotaExhaustedError, type InferenceProvider, type InferRequest } from "@/domains/ai";

export class FallbackProvider implements InferenceProvider {
  private readonly primary: InferenceProvider;
  private readonly fallback: InferenceProvider;

  constructor(primary: InferenceProvider, fallback: InferenceProvider) {
    this.primary = primary;
    this.fallback = fallback;
  }

  async generate(request: InferRequest) {
    try {
      return await this.primary.generate(request);
    } catch (error) {
      if (!(error instanceof QuotaExhaustedError)) throw error;
      return this.fallback.generate(request);
    }
  }
}
