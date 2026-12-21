import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { allowlistRequestFor, createQuestionRegistry, runQuestionToolCall, type QuestionTools } from "@/domains/ai";
import { createPdfImportRepository } from "@/domains/finance";
import { createTestApp, createAccountFor, USER_A, USER_B, type TestApp } from "@/app/tests/support/test-app.support";
import { stageAndConfirm, uploadStatement, type BatchedImport } from "@/app/tests/support/statement-pdf.support";
import { createFakeInference } from "@/app/tests/support/inference.support";
import {
  createUserDocumentIndexer,
  openSqliteVecStore,
  type IndexableStatement,
  type IndexerDeps,
  type SearchDeps,
  type SqliteVecStore,
} from "@/domains/rag";
import { createFailingEmbedding, createFakeEmbedding } from "@/domains/rag/tests/support/fakes";

const REQUEST = allowlistRequestFor({ mode: "question", pendingAction: null }, "owner");
const TOOLS: QuestionTools = {
  readMonthSummary: async () => ({ competenceMonth: "2026-11-01", monthTotal: "0.00", spendLeft: "0.00" }),
  readLastConfirmedWrite: async () => null,
  readCommitments: async () => [],
};

interface SearchBody {
  results?: { documentId: string; excerpt: string }[];
  error?: string;
}

function openStore(path: string): SqliteVecStore {
  const result = openSqliteVecStore({ path, model: "fake-embed", dimensions: 2 });
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

function statementOf(id: string, description: string, amountCents: number): IndexableStatement {
  return {
    id,
    cardId: null,
    periodStart: null,
    periodEnd: null,
    lines: [{ linePosition: 1, purchaseDate: "2026-11-05", description, amountCents }],
  };
}

function activeIdsOf(testApp: TestApp): SearchDeps["activeDocumentIds"] {
  return (userId, ids) => createPdfImportRepository(testApp.db, userId).findActiveIds(ids);
}

function withEveryDocumentActive(deps: SearchDeps): SearchDeps {
  return { ...deps, activeDocumentIds: async (_userId, ids) => ids };
}

async function stageOnly(testApp: TestApp, userId: string, lines: string[], accountId?: string): Promise<string> {
  const uploaded = (await (await uploadStatement(testApp, userId, lines, accountId)).json()) as { id: string };
  const extracted = await testApp.container.pdfImports.extractStaged(userId, uploaded.id);
  if (!extracted.ok) throw new Error(extracted.error);
  return uploaded.id;
}

async function search(deps: SearchDeps, userId: string, query: string, extra: Record<string, unknown> = {}) {
  const registry = createQuestionRegistry(TOOLS, deps);
  const content = await runQuestionToolCall(
    registry,
    REQUEST,
    { userId, conversationId: null },
    {
      id: "call_1",
      name: "search_documents",
      arguments: JSON.stringify({ query, limit: 10, ...extra }),
    },
  );
  return JSON.parse(content) as SearchBody;
}

describe("documentos do usuário na busca RAG", () => {
  let directory: string;
  let store: SqliteVecStore;
  let deps: SearchDeps;
  let testApp: TestApp;

  beforeEach(async () => {
    directory = mkdtempSync(join(tmpdir(), "rag-user-docs-"));
    store = openStore(join(directory, "rag.sqlite"));
    deps = { embedding: createFakeEmbedding(2), store };
    testApp = await createTestApp({ documentRag: deps });
    deps = { ...deps, activeDocumentIds: activeIdsOf(testApp) };
  });

  afterEach(async () => {
    await testApp.db.close();
    store.close();
    rmSync(directory, { recursive: true, force: true });
    vi.restoreAllMocks();
  });

  it("indexa o extrato após a extração e não mostra documentos de outro usuário", async () => {
    const userA: BatchedImport = await stageAndConfirm(testApp, USER_A, ["05/11/2026 PADARIA CENTRAL -42,50"]);
    await stageAndConfirm(testApp, USER_B, ["06/11/2026 FARMACIA VIDA -19,90"]);

    const forA = await search(deps, USER_A, "padaria");
    const forB = await search(deps, USER_B, "padaria");

    expect(forA.results).toEqual([
      { documentId: userA.id, excerpt: expect.stringContaining("PADARIA CENTRAL -42,50") },
    ]);
    expect(forA.results?.[0]?.excerpt).toContain("[tipo conta");
    expect(JSON.stringify(forB)).not.toContain("PADARIA");
    expect(JSON.stringify(await search(deps, USER_B, "farmacia"))).toContain("FARMACIA VIDA");
  });

  it("reindexar substitui o conteúdo do documento sem duplicar chunks", async () => {
    const indexer = createUserDocumentIndexer(deps);
    const synthetic = withEveryDocumentActive(deps);

    await indexer.index(USER_A, statementOf("doc-1", "CAFE", -500));
    await indexer.index(USER_A, statementOf("doc-1", "CAFE", -500));
    const afterTwice = await search(synthetic, USER_A, "cafe", { limit: 20 });
    await indexer.index(USER_A, statementOf("doc-1", "MERCADO", -9000));

    expect(afterTwice.results).toHaveLength(1);
    expect(JSON.stringify(await search(synthetic, USER_A, "cafe", { limit: 20 }))).not.toContain("CAFE");
    expect(JSON.stringify(await search(synthetic, USER_A, "mercado", { limit: 20 }))).toContain("MERCADO");
  });

  it("falha de embedding mantém o índice anterior do documento", async () => {
    const synthetic = withEveryDocumentActive(deps);
    await createUserDocumentIndexer(deps).index(USER_A, statementOf("doc-2", "ACADEMIA", -11000));

    const failed = await createUserDocumentIndexer({ embedding: createFailingEmbedding(), store }).index(
      USER_A,
      statementOf("doc-2", "OUTRO", -100),
    );
    const kept = await search(synthetic, USER_A, "academia");

    expect(failed).toMatchObject({ ok: false, error: { code: "embedding-unavailable" } });
    expect(kept.results).toHaveLength(1);
    expect(kept.results?.[0]?.excerpt).toContain("ACADEMIA");
  });

  it("falha de indexação não altera o upload nem a extração", async () => {
    const failingApp = await createTestApp({
      documentRag: { embedding: createFailingEmbedding(), store },
    });
    const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
    try {
      const entry = await stageAndConfirm(failingApp, USER_A, ["05/11/2026 PADARIA CENTRAL -42,50"]);

      expect(entry.status).toMatch(/audit_pending|under_review/);
      expect(logged).toHaveBeenCalledWith(expect.stringContaining("user document indexing failed"));
    } finally {
      await failingApp.db.close();
    }
  });

  it("a tool rejeita userId vindo do modelo e limite acima do máximo", async () => {
    const forgedUser = await runQuestionToolCall(
      createQuestionRegistry(TOOLS, deps),
      REQUEST,
      { userId: USER_A, conversationId: null },
      {
        id: "call_1",
        name: "search_documents",
        arguments: JSON.stringify({ query: "padaria", limit: 5, userId: USER_B }),
      },
    );
    const tooMany = await runQuestionToolCall(
      createQuestionRegistry(TOOLS, deps),
      REQUEST,
      { userId: USER_A, conversationId: null },
      {
        id: "call_2",
        name: "search_documents",
        arguments: JSON.stringify({ query: "padaria", limit: 500 }),
      },
    );

    expect(forgedUser).toBe('{"error":"invalid-arguments"}');
    expect(tooMany).toBe('{"error":"invalid-arguments"}');
  });

  it("remover import apaga o índice e a busca volta vazia", async () => {
    const id = await stageOnly(testApp, USER_A, ["05/11/2026 PADARIA CENTRAL -42,50"]);
    expect(JSON.stringify(await search(deps, USER_A, "padaria"))).toContain("PADARIA");

    const removed = await testApp.container.pdfImports.remove(USER_A, id);
    const raw = await store.search({ userId: USER_A }, { vector: [1, 1], limit: 10 });

    expect(removed).toEqual({ ok: true, value: null });
    expect(raw.ok && raw.value).toEqual([]);
    expect(await search(deps, USER_A, "padaria")).toEqual({ results: [] });
  });

  it("descartar import apaga o índice", async () => {
    const id = await stageOnly(testApp, USER_A, ["05/11/2026 PADARIA CENTRAL -42,50"]);

    const discarded = await testApp.container.pdfImports.discard(USER_A, id);
    const raw = await store.search({ userId: USER_A }, { vector: [1, 1], limit: 10 });

    expect(discarded.ok).toBe(true);
    expect(raw.ok && raw.value).toEqual([]);
  });

  it("ocultar import mantém o índice, mas a busca não devolve o documento", async () => {
    const id = await stageOnly(testApp, USER_A, ["05/11/2026 PADARIA CENTRAL -42,50"]);

    const hidden = await testApp.container.pdfImports.hide(USER_A, id);
    const raw = await store.search({ userId: USER_A }, { vector: [1, 1], limit: 10 });

    expect(hidden.ok).toBe(true);
    expect(raw.ok && raw.value.map((hit) => hit.sourceId)).toEqual([id]);
    expect(await search(deps, USER_A, "padaria")).toEqual({ results: [] });
  });

  it("falha da limpeza não desfaz a remoção e a busca continua filtrando", async () => {
    const failingDeps: IndexerDeps = {
      embedding: deps.embedding,
      store: {
        ...store,
        deleteBySource: async () => ({ ok: false, error: { code: "store-failure", message: "Falha." } }),
      },
    };
    const failingApp = await createTestApp({ documentRag: failingDeps });
    const failingSearch: SearchDeps = { ...failingDeps, activeDocumentIds: activeIdsOf(failingApp) };
    const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
    try {
      const id = await stageOnly(failingApp, USER_A, ["05/11/2026 PADARIA CENTRAL -42,50"]);

      const removed = await failingApp.container.pdfImports.remove(USER_A, id);

      expect(removed).toEqual({ ok: true, value: null });
      expect(await failingApp.container.pdfImports.getById(USER_A, id)).toMatchObject({
        ok: false,
        error: "import-not-found",
      });
      expect(logged).toHaveBeenCalledWith(expect.stringContaining("user document cleanup failed"));
      expect(await search(failingSearch, USER_A, "padaria")).toEqual({ results: [] });
    } finally {
      await failingApp.db.close();
    }
  });

  it("usuário B não remove nem vê o índice do usuário A", async () => {
    const id = await stageOnly(testApp, USER_A, ["05/11/2026 PADARIA CENTRAL -42,50"]);

    const attempt = await testApp.container.pdfImports.remove(USER_B, id);
    await createUserDocumentIndexer(deps).removeDocument(USER_B, id);
    const raw = await store.search({ userId: USER_A }, { vector: [1, 1], limit: 10 });

    expect(attempt).toEqual({ ok: false, error: "import-not-found" });
    expect(raw.ok && raw.value.map((hit) => hit.sourceId)).toEqual([id]);
    expect(JSON.stringify(await search(deps, USER_B, "padaria"))).not.toContain("PADARIA");
  });

  it("resolver conflito com substituição apaga o índice do import rival", async () => {
    const accountId = await createAccountFor(testApp, USER_A, "Conta do extrato");
    const first = await stageOnly(testApp, USER_A, ["05/11/2026 PADARIA CENTRAL -42,50"], accountId);
    const second = await stageOnly(testApp, USER_A, ["05/11/2026 FARMACIA VIDA -19,90"], accountId);
    expect(first).not.toBe(second);

    const resolved = await testApp.container.pdfImports.resolveConflict(USER_A, second, "replace");

    expect(resolved.ok).toBe(true);
    expect(JSON.stringify(await search(deps, USER_A, "padaria"))).not.toContain("PADARIA");
    expect(JSON.stringify(await search(deps, USER_A, "farmacia"))).toContain("FARMACIA VIDA");
  });

  it("pelo container, índice órfão de import removido não volta na busca; o ativo volta", async () => {
    const inference = createFakeInference([
      {
        ok: true,
        value: {
          kind: "tool_calls",
          toolCalls: [
            { id: "call_1", name: "search_documents", arguments: JSON.stringify({ query: "padaria", limit: 10 }) },
          ],
        },
      },
      { ok: true, value: { kind: "text", text: "Resposta." } },
    ]);
    const app = await createTestApp({ documentRag: { embedding: createFakeEmbedding(2), store }, inference });
    try {
      const active = await stageOnly(app, USER_A, ["05/11/2026 PADARIA CENTRAL -42,50"]);
      const removed = await stageOnly(app, USER_A, ["06/11/2026 PADARIA NORTE -10,00"]);
      expect(active).not.toBe(removed);
      await app.container.pdfImports.remove(USER_A, removed);
      await createUserDocumentIndexer({ embedding: createFakeEmbedding(2), store }).index(
        USER_A,
        statementOf(removed, "PADARIA NORTE", -1000),
      );

      await app.container.assistant.ask(USER_A, { message: "padaria", statement: null });

      const sent = JSON.stringify(inference.calls.at(-1)?.messages);
      expect(sent).toContain("PADARIA CENTRAL");
      expect(sent).not.toContain("PADARIA NORTE");
    } finally {
      await app.db.close();
    }
  });
});
