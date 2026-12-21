import type { InferenceProvider } from "@/domains/ai";
import { FallbackProvider, OllamaProvider, WorkersAiProvider, type OllamaCallObserver } from "@/infra";
import type { Env } from "@/shared";
import { resolveInferenceConfig, type ProviderConfig } from "@/app/inference/inference.config";

export function createInferenceProvider(env: Env, onOllamaCall?: OllamaCallObserver): InferenceProvider {
  const config = resolveInferenceConfig(env);
  const primary = buildProvider(config.primary, env, onOllamaCall);
  if (config.fallback === undefined) return primary;
  return new FallbackProvider(primary, buildProvider(config.fallback, env, onOllamaCall));
}

function buildProvider(config: ProviderConfig, env: Env, onOllamaCall?: OllamaCallObserver): InferenceProvider {
  if (config.name === "ollama") return new OllamaProvider(config.baseUrl, config.model, onOllamaCall);
  return new WorkersAiProvider(env.AI, config.model);
}
