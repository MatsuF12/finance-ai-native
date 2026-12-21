import type { EmbeddingPort } from "@/domains/rag/ports/embedding.port";
import type { ChunkRecord, SearchHit, VectorStorePort } from "@/domains/rag/ports/vector-store.port";
import type { RagSourceKind, TenantScope } from "@/domains/rag/rag.types";
import type { Result } from "@/shared/types";

export interface EmbeddingSpy extends EmbeddingPort {
  calls: string[][];
}

export function createFakeEmbedding(dimensions = 2): EmbeddingSpy {
  const calls: string[][] = [];
  return {
    model: "fake-embed",
    dimensions,
    calls,
    async embed(texts) {
      calls.push(texts);
      return { ok: true, value: texts.map((text) => vectorFor(text, dimensions)) };
    },
  };
}

export function createFailingEmbedding(): EmbeddingPort {
  return {
    model: "fake-embed",
    dimensions: 2,
    async embed() {
      return { ok: false, error: { code: "embedding-unavailable", message: "Indisponível." } };
    },
  };
}

interface StoredRow extends ChunkRecord {
  userId: string;
  source: RagSourceKind;
}

export interface MemoryStore extends VectorStorePort {
  rows(): StoredRow[];
}

export function createMemoryStore(): MemoryStore {
  let stored: StoredRow[] = [];
  return {
    rows: () => stored,
    async upsertChunks(scope, source, items) {
      stored = [...stored, ...items.map((item) => ({ ...item, userId: scope.userId, source }))];
      return { ok: true, value: undefined };
    },
    async deleteBySource(scope, source, sourceId) {
      stored = stored.filter(
        (row) => !(row.userId === scope.userId && row.source === source && row.sourceId === sourceId),
      );
      return { ok: true, value: undefined };
    },
    async replaceBySource(scope, source, sourceId, items) {
      const kept = stored.filter(
        (row) => !(row.userId === scope.userId && row.source === source && row.sourceId === sourceId),
      );
      stored = [...kept, ...items.map((item) => ({ ...item, userId: scope.userId, source }))];
      return { ok: true, value: undefined };
    },
    async search(scope: TenantScope, query): Promise<Result<SearchHit[], never>> {
      const hits = stored
        .filter((row) => row.userId === scope.userId)
        .filter((row) => !query.sources || query.sources.includes(row.source))
        .slice(0, query.limit)
        .map((row) => ({ source: row.source, sourceId: row.sourceId, index: row.index, text: row.text, distance: 0 }));
      return { ok: true, value: hits };
    },
  };
}

function vectorFor(text: string, dimensions: number): number[] {
  return Array.from({ length: dimensions }, (_, position) => (position === 0 ? text.length : 1));
}
