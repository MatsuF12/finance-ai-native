import type { InferenceProvider } from "@/domains/ai";
import { FallbackProvider, OllamaProvider, WorkersAiProvider } from "@/infra";
import type { Env } from "@/shared";
import { resolveInferenceConfig, type ProviderConfig } from "@/app/inference/inference.config";

export function createInferenceProvider(env: Env): InferenceProvider {
  const config = resolveInferenceConfig(env);
  const primary = buildProvider(config.primary, env);
  if (config.fallback === undefined) return primary;
  return new FallbackProvider(primary, buildProvider(config.fallback, env));
}

function buildProvider(config: ProviderConfig, env: Env): InferenceProvider {
  if (config.name === "ollama") return new OllamaProvider(config.baseUrl, config.model);
  return new WorkersAiProvider(env.AI, config.model);
}
