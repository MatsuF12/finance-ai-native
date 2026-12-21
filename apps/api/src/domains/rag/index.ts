export { chunkText, type Chunk, type ChunkOptions } from "@/domains/rag/chunking/chunk-text";
export type { EmbeddingPort } from "@/domains/rag/ports/embedding.port";
export type { ChunkRecord, SearchHit, SearchQuery, VectorStorePort } from "@/domains/rag/ports/vector-store.port";
export type { IndexingJob, IndexingJobPort } from "@/domains/rag/ports/indexing-job.port";
export { createOllamaEmbedding, type OllamaEmbeddingOptions } from "@/domains/rag/adapters/ollama-embedding";
export { createSyncIndexingJob } from "@/domains/rag/adapters/sync-indexing-job";
export {
  openSqliteVecStore,
  type SqliteVecStore,
  type SqliteVecStoreOptions,
} from "@/domains/rag/adapters/sqlite-vec-store";
export { indexDocument, type IndexerDeps, type IndexResult } from "@/domains/rag/indexer";
export {
  createUserDocumentIndexer,
  type IndexableStatement,
  type UserDocumentIndexer,
} from "@/domains/rag/sources/user-documents/user-document-indexer";
export { openDocumentRag } from "@/domains/rag/sources/user-documents/open-document-rag";
export { MAX_SEARCH_LIMIT, searchChunks, type SearchDeps, type SearchInput } from "@/domains/rag/search";
export {
  RAG_SOURCE_KINDS,
  type RagError,
  type RagErrorCode,
  type RagSourceKind,
  type TenantScope,
} from "@/domains/rag/rag.types";
