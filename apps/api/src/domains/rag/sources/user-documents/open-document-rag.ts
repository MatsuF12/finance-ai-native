import { createOllamaEmbedding } from "@/domains/rag/adapters/ollama-embedding";
import { openSqliteVecStore } from "@/domains/rag/adapters/sqlite-vec-store";
import type { IndexerDeps } from "@/domains/rag/indexer";

const DEFAULT_OLLAMA_URL = "http://localhost:11434";
const DEFAULT_EMBEDDING_MODEL = "nomic-embed-text";
const DEFAULT_EMBEDDING_DIMENSIONS = 768;
const DEFAULT_EMBEDDING_TIMEOUT_MS = 30_000;

export function openDocumentRag(env: Record<string, string | undefined>): IndexerDeps | undefined {
  const path = env.RAG_INDEX_PATH;
  if (path === undefined || path === "") return undefined;

  const model = env.RAG_EMBEDDING_MODEL ?? DEFAULT_EMBEDDING_MODEL;
  const dimensions = Number(env.RAG_EMBEDDING_DIMENSIONS ?? DEFAULT_EMBEDDING_DIMENSIONS);
  const embedding = createOllamaEmbedding({
    baseUrl: env.OLLAMA_URL ?? DEFAULT_OLLAMA_URL,
    model,
    dimensions,
    timeoutMs: DEFAULT_EMBEDDING_TIMEOUT_MS,
  });
  if (!embedding.ok) return disabled(embedding.error.code);
  const store = openSqliteVecStore({ path, model, dimensions });
  if (!store.ok) return disabled(store.error.code);
  return { embedding: embedding.value, store: store.value };
}

function disabled(code: string): undefined {
  console.error(JSON.stringify({ message: "user document rag disabled", code }));
  return undefined;
}
