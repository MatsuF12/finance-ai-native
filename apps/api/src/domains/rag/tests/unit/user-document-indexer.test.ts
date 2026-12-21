import { describe, expect, it } from "vitest";
import {
  createUserDocumentIndexer,
  type IndexableStatement,
} from "@/domains/rag/sources/user-documents/user-document-indexer";
import { createFakeEmbedding, createMemoryStore } from "@/domains/rag/tests/support/fakes";

function statementOf(id: string): IndexableStatement {
  return {
    id,
    cardId: null,
    periodStart: null,
    periodEnd: null,
    lines: [{ linePosition: 1, purchaseDate: "2026-11-05", description: "CAFE", amountCents: -500 }],
  };
}

describe("removeDocument", () => {
  it("apaga só o documento do usuário informado", async () => {
    const store = createMemoryStore();
    const indexer = createUserDocumentIndexer({ embedding: createFakeEmbedding(), store });
    await indexer.index("user-1", statementOf("imp-1"));
    await indexer.index("user-2", statementOf("imp-1"));

    const result = await indexer.removeDocument("user-2", "imp-1");

    expect(result).toEqual({ ok: true, value: undefined });
    expect(store.rows().map((row) => row.userId)).toEqual(["user-1"]);
  });
});
