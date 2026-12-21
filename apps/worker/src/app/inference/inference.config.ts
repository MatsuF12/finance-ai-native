import { z } from "zod";
import type { Env } from "@/shared";

export type ProviderConfig = { name: "workers-ai"; model: string } | { name: "ollama"; baseUrl: string; model: string };

export interface InferenceConfig {
  primary: ProviderConfig;
  fallback?: ProviderConfig;
}

export function resolveInferenceConfig(env: Env): InferenceConfig {
  const config = envSchema.parse(env);
  if (config.ENVIRONMENT === "development") {
    return { primary: resolveOllama(config), fallback: resolveFallback(config) };
  }
  return { primary: resolveProductionPrimary(config), fallback: resolveFallback(config) };
}

function resolveProductionPrimary(config: EnvConfig): ProviderConfig {
  if (config.OLLAMA_BASE_URL !== undefined || config.OLLAMA_MODEL !== undefined) {
    throw new Error("Production must not configure Ollama (FS-01, FS-23).");
  }
  return resolveWorkersAi(config);
}

function resolveFallback(config: EnvConfig): ProviderConfig | undefined {
  if (config.FALLBACK_PROVIDER === undefined) return undefined;
  if (config.FALLBACK_PROVIDER === "workers-ai") return resolveWorkersAi(config);
  if (config.ENVIRONMENT === "production") {
    throw new Error("Production fallback must not be Ollama (FS-01).");
  }
  return resolveOllama(config);
}

function resolveWorkersAi(config: EnvConfig): ProviderConfig {
  if (config.WORKERS_AI_MODEL === undefined) {
    throw new Error("WORKERS_AI_MODEL is required for Workers AI.");
  }
  if (config.WORKERS_AI_MODEL !== PRODUCTION_MODEL) {
    throw new Error(`Workers AI must run ${PRODUCTION_MODEL} (FS-23).`);
  }
  return { name: "workers-ai", model: config.WORKERS_AI_MODEL };
}

function resolveOllama(config: EnvConfig): ProviderConfig {
  if (config.OLLAMA_BASE_URL === undefined) {
    throw new Error("OLLAMA_BASE_URL is required for Ollama.");
  }
  const model = config.OLLAMA_MODEL ?? DEVELOPMENT_MODEL;
  if (!DEVELOPMENT_MODELS.includes(model)) {
    throw new Error(`Ollama must run ${DEVELOPMENT_MODELS.join(" or ")} (FS-23, ADR-025).`);
  }
  return { name: "ollama", baseUrl: config.OLLAMA_BASE_URL, model };
}

const PRODUCTION_MODEL = "@cf/zai-org/glm-4.7-flash";
const DEVELOPMENT_MODEL = "qwen2.5:14b";
const DEVELOPMENT_MODELS: readonly string[] = [DEVELOPMENT_MODEL, "gemma4:e2b"];

const emptyAsUndefined = (value: unknown): unknown => (value === "" ? undefined : value);

const envSchema = z.object({
  ENVIRONMENT: z.enum(["production", "development"]),
  WORKERS_AI_MODEL: z.preprocess(emptyAsUndefined, z.string().optional()),
  OLLAMA_BASE_URL: z.preprocess(emptyAsUndefined, z.string().url().optional()),
  OLLAMA_MODEL: z.preprocess(emptyAsUndefined, z.string().optional()),
  FALLBACK_PROVIDER: z.preprocess(emptyAsUndefined, z.enum(["workers-ai", "ollama"]).optional()),
});

type EnvConfig = z.infer<typeof envSchema>;
