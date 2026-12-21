import type { RagError, RagSourceKind, TenantScope } from "@/domains/rag/rag.types";
import type { Result } from "@/shared/types";

export interface IndexingJob {
  userScope: TenantScope;
  source: RagSourceKind;
  sourceId: string;
  text: string;
}

export interface IndexingJobPort {
  enqueue(job: IndexingJob): Promise<Result<void, RagError>>;
}
