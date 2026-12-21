import { z } from "zod";
import type { EmbeddingPort } from "@/domains/rag/ports/embedding.port";
import type { RagError } from "@/domains/rag/rag.types";
import type { Result } from "@/shared/types";

const ollamaOptionsSchema = z.object({
  baseUrl: z.url(),
  model: z.string().min(1),
  dimensions: z.number().int().positive(),
  timeoutMs: z.number().int().positive(),
});

const embedResponseSchema = z.object({
  embeddings: z.array(z.array(z.number().finite())),
});

export type OllamaEmbeddingOptions = z.input<typeof ollamaOptionsSchema>;

type Config = z.output<typeof ollamaOptionsSchema>;

export function createOllamaEmbedding(
  options: OllamaEmbeddingOptions,
  fetchImpl: typeof fetch = fetch,
): Result<EmbeddingPort, RagError> {
  const parsed = ollamaOptionsSchema.safeParse(options);
  if (!parsed.success) {
    return {
      ok: false,
      error: { code: "invalid-input", message: "Configuração do modelo de embeddings inválida." },
    };
  }

  const config = parsed.data;
  const endpoint = new URL("/api/embed", config.baseUrl).toString();

  return {
    ok: true,
    value: {
      model: config.model,
      dimensions: config.dimensions,
      embed: (texts) => embedTexts(config, endpoint, fetchImpl, texts),
    },
  };
}

async function embedTexts(
  config: Config,
  endpoint: string,
  fetchImpl: typeof fetch,
  texts: string[],
): Promise<Result<number[][], RagError>> {
  if (texts.length === 0) return { ok: true, value: [] };

  let response: Response;
  try {
    response = await fetchImpl(endpoint, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ model: config.model, input: texts }),
      signal: AbortSignal.timeout(config.timeoutMs),
    });
  } catch {
    return unavailable();
  }
  if (!response.ok) return unavailable();

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    return invalidResponse();
  }

  const parsed = embedResponseSchema.safeParse(payload);
  if (!parsed.success || parsed.data.embeddings.length !== texts.length) return invalidResponse();

  const vectors = parsed.data.embeddings;
  if (vectors.some((vector) => vector.length !== config.dimensions)) {
    return {
      ok: false,
      error: {
        code: "embedding-dimension-mismatch",
        message: "Dimensão do embedding não confere com a configuração do modelo.",
      },
    };
  }

  return { ok: true, value: vectors };
}

function unavailable(): Result<never, RagError> {
  return {
    ok: false,
    error: { code: "embedding-unavailable", message: "Serviço de embeddings indisponível. Tente novamente." },
  };
}

function invalidResponse(): Result<never, RagError> {
  return {
    ok: false,
    error: { code: "embedding-invalid-response", message: "Resposta inválida do serviço de embeddings." },
  };
}
