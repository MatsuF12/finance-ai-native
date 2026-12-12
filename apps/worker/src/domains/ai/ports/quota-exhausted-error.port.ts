export class QuotaExhaustedError extends Error {
  constructor(provider: string) {
    super(`${provider}: free quota exhausted`);
    this.name = "QuotaExhaustedError";
  }
}
