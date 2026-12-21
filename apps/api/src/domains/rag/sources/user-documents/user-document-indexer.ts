import { indexDocument, type IndexerDeps, type IndexResult } from "@/domains/rag/indexer";
import type { RagError } from "@/domains/rag/rag.types";
import { statementText, type StatementTextLine } from "@/domains/rag/sources/user-documents/statement-text";
import type { Result } from "@/shared/types";

export interface IndexableStatement {
  id: string;
  cardId: string | null;
  periodStart: string | null;
  periodEnd: string | null;
  lines: readonly StatementTextLine[];
}

export interface UserDocumentIndexer {
  index(userId: string, statement: IndexableStatement): Promise<Result<IndexResult, RagError>>;
  removeDocument(userId: string, importId: string): Promise<Result<void, RagError>>;
}

export function createUserDocumentIndexer(deps: IndexerDeps): UserDocumentIndexer {
  return {
    index(userId, statement) {
      return indexDocument(deps, {
        userScope: { userId },
        source: "document",
        sourceId: statement.id,
        text: statementText({
          kind: statement.cardId === null ? "account" : "card",
          periodStart: statement.periodStart,
          periodEnd: statement.periodEnd,
          lines: statement.lines,
        }),
      });
    },
    removeDocument(userId, importId) {
      return deps.store.deleteBySource({ userId }, "document", importId);
    },
  };
}
