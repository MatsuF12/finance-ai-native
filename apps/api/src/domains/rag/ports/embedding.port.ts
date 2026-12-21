import type { RagError } from "@/domains/rag/rag.types";
import type { Result } from "@/shared/types";

export interface EmbeddingPort {
  readonly model: string;
  readonly dimensions: number;
  embed(texts: string[]): Promise<Result<number[][], RagError>>;
}
