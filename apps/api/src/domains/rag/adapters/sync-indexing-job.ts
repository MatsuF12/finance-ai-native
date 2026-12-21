import type { IndexingJobPort } from "@/domains/rag/ports/indexing-job.port";
import { indexDocument, type IndexerDeps } from "@/domains/rag/indexer";
import type { Result } from "@/shared/types";

export function createSyncIndexingJob(deps: IndexerDeps): IndexingJobPort {
  return {
    async enqueue(job) {
      const result = await indexDocument(deps, job);
      if (!result.ok) return result;
      return { ok: true, value: undefined } satisfies Result<void, never>;
    },
  };
}
