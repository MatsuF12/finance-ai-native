import { chunkText } from "@/domains/rag/chunking/chunk-text";
import type { EmbeddingPort } from "@/domains/rag/ports/embedding.port";
import type { ChunkRecord, VectorStorePort } from "@/domains/rag/ports/vector-store.port";
import type { IndexingJob } from "@/domains/rag/ports/indexing-job.port";
import { parseTenantScope, type RagError } from "@/domains/rag/rag.types";
import type { Result } from "@/shared/types";

export interface IndexerDeps {
  embedding: EmbeddingPort;
  store: VectorStorePort;
}

export interface IndexResult {
  chunks: number;
}

const CHUNK_OPTIONS = { maxChars: 1000, overlapChars: 150 };
const EMBED_BATCH_SIZE = 32;

export async function indexDocument(deps: IndexerDeps, job: IndexingJob): Promise<Result<IndexResult, RagError>> {
  const scope = parseTenantScope(job.userScope);
  if (!scope.ok) return scope;

  const chunked = chunkText(job.text, CHUNK_OPTIONS);
  if (!chunked.ok) return chunked;

  const chunks = chunked.value;
  const records: ChunkRecord[] = [];
  for (let start = 0; start < chunks.length; start += EMBED_BATCH_SIZE) {
    const batch = chunks.slice(start, start + EMBED_BATCH_SIZE);
    const embedded = await deps.embedding.embed(batch.map((chunk) => chunk.text));
    if (!embedded.ok) return embedded;

    for (const [position, chunk] of batch.entries()) {
      const vector = embedded.value[position];
      if (!vector) {
        return {
          ok: false,
          error: { code: "embedding-invalid-response", message: "Resposta inválida do serviço de embeddings." },
        };
      }
      records.push({ sourceId: job.sourceId, index: chunk.index, text: chunk.text, vector });
    }
  }

  const replaced = await deps.store.replaceBySource(scope.value, job.source, job.sourceId, records);
  if (!replaced.ok) return replaced;

  return { ok: true, value: { chunks: records.length } };
}
