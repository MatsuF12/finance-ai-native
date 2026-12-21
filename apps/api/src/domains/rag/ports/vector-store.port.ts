import type { RagError, RagSourceKind, TenantScope } from "@/domains/rag/rag.types";
import type { Result } from "@/shared/types";

export interface ChunkRecord {
  sourceId: string;
  index: number;
  text: string;
  vector: number[];
}

export interface SearchQuery {
  vector: number[];
  limit: number;
  sources?: RagSourceKind[];
}

export interface SearchHit {
  source: RagSourceKind;
  sourceId: string;
  index: number;
  text: string;
  distance: number;
}

export interface VectorStorePort {
  upsertChunks(scope: TenantScope, source: RagSourceKind, items: ChunkRecord[]): Promise<Result<void, RagError>>;
  deleteBySource(scope: TenantScope, source: RagSourceKind, sourceId: string): Promise<Result<void, RagError>>;
  replaceBySource(
    scope: TenantScope,
    source: RagSourceKind,
    sourceId: string,
    items: ChunkRecord[],
  ): Promise<Result<void, RagError>>;
  search(scope: TenantScope, query: SearchQuery): Promise<Result<SearchHit[], RagError>>;
}
