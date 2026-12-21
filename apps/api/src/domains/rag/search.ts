import { z } from "zod";
import type { EmbeddingPort } from "@/domains/rag/ports/embedding.port";
import type { SearchHit, VectorStorePort } from "@/domains/rag/ports/vector-store.port";
import {
  parseTenantScope,
  RAG_SOURCE_KINDS,
  type RagError,
  type RagSourceKind,
  type TenantScope,
} from "@/domains/rag/rag.types";
import type { Result } from "@/shared/types";

export const MAX_SEARCH_LIMIT = 20;

export interface SearchDeps {
  embedding: EmbeddingPort;
  store: VectorStorePort;
  activeDocumentIds?: (userId: string, sourceIds: string[]) => Promise<string[]>;
}

export interface SearchInput {
  query: string;
  limit: number;
  sources?: RagSourceKind[];
}

const searchInputSchema = z.object({
  query: z.string().trim().min(1),
  limit: z.number().int().min(1).max(MAX_SEARCH_LIMIT),
  sources: z.array(z.enum(RAG_SOURCE_KINDS)).min(1).optional(),
});

export async function searchChunks(
  deps: SearchDeps,
  userScope: TenantScope,
  input: SearchInput,
): Promise<Result<SearchHit[], RagError>> {
  const scope = parseTenantScope(userScope);
  if (!scope.ok) return scope;

  const parsed = searchInputSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: { code: "invalid-input", message: "Busca inválida." } };
  }

  const embedded = await deps.embedding.embed([parsed.data.query]);
  if (!embedded.ok) return embedded;

  const vector = embedded.value[0];
  if (!vector) {
    return {
      ok: false,
      error: { code: "embedding-invalid-response", message: "Resposta inválida do serviço de embeddings." },
    };
  }

  const searched = await deps.store.search(scope.value, {
    vector,
    limit: parsed.data.limit,
    sources: parsed.data.sources,
  });
  if (!searched.ok) return searched;
  return keepActiveDocuments(deps, scope.value.userId, searched.value);
}

async function keepActiveDocuments(
  deps: SearchDeps,
  userId: string,
  hits: SearchHit[],
): Promise<Result<SearchHit[], RagError>> {
  const documentIds = [...new Set(hits.filter((hit) => hit.source === "document").map((hit) => hit.sourceId))];
  if (documentIds.length === 0) return { ok: true, value: hits };

  let active: Set<string>;
  try {
    const found = deps.activeDocumentIds === undefined ? [] : await deps.activeDocumentIds(userId, documentIds);
    active = new Set(found);
  } catch {
    return { ok: false, error: { code: "store-failure", message: "Falha ao consultar os documentos ativos." } };
  }
  return { ok: true, value: hits.filter((hit) => hit.source !== "document" || active.has(hit.sourceId)) };
}
