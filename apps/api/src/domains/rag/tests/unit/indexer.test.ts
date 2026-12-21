import { describe, expect, it } from "vitest";
import { indexDocument } from "@/domains/rag/indexer";
import { createSyncIndexingJob } from "@/domains/rag/adapters/sync-indexing-job";
import type { EmbeddingPort } from "@/domains/rag/ports/embedding.port";
import { createFailingEmbedding, createFakeEmbedding, createMemoryStore } from "@/domains/rag/tests/support/fakes";

const scope = { userId: "user-1" };

describe("indexDocument", () => {
  it("divide, embute e grava os chunks com o escopo do usuário", async () => {
    const embedding = createFakeEmbedding();
    const store = createMemoryStore();

    const result = await indexDocument(
      { embedding, store },
      { userScope: scope, source: "document", sourceId: "doc-1", text: "primeiro\nsegundo\n" },
    );

    expect(result).toEqual({ ok: true, value: { chunks: 1 } });
    expect(store.rows()).toEqual([
      {
        userId: "user-1",
        source: "document",
        sourceId: "doc-1",
        index: 0,
        text: "primeiro\nsegundo\n",
        vector: [17, 1],
      },
    ]);
  });

  it("reindexar apaga os chunks anteriores da mesma fonte", async () => {
    const store = createMemoryStore();
    const deps = { embedding: createFakeEmbedding(), store };

    await indexDocument(deps, { userScope: scope, source: "transaction", sourceId: "t-1", text: "versão antiga\n" });
    const result = await indexDocument(deps, {
      userScope: scope,
      source: "transaction",
      sourceId: "t-1",
      text: "versão nova\n",
    });

    expect(result).toEqual({ ok: true, value: { chunks: 1 } });
    expect(store.rows().map((row) => row.text)).toEqual(["versão nova\n"]);
  });

  it("texto vazio na reindexação remove os chunks anteriores sem chamar embedding", async () => {
    const store = createMemoryStore();
    const embedding = createFakeEmbedding();
    const deps = { embedding, store };

    await indexDocument(deps, { userScope: scope, source: "document", sourceId: "doc-1", text: "conteúdo\n" });
    embedding.calls.length = 0;
    const result = await indexDocument(deps, { userScope: scope, source: "document", sourceId: "doc-1", text: "  \n" });

    expect(result).toEqual({ ok: true, value: { chunks: 0 } });
    expect(store.rows()).toEqual([]);
    expect(embedding.calls).toEqual([]);
  });

  it("falha de embedding mantém o índice anterior intacto", async () => {
    const store = createMemoryStore();
    await indexDocument(
      { embedding: createFakeEmbedding(), store },
      { userScope: scope, source: "document", sourceId: "doc-1", text: "original\n" },
    );

    const result = await indexDocument(
      { embedding: createFailingEmbedding(), store },
      { userScope: scope, source: "document", sourceId: "doc-1", text: "novo\n" },
    );

    expect(result).toMatchObject({ ok: false, error: { code: "embedding-unavailable" } });
    expect(store.rows().map((row) => row.text)).toEqual(["original\n"]);
  });

  it("rejeita escopo vazio antes de tocar no embedding ou no índice", async () => {
    const embedding = createFakeEmbedding();
    const store = createMemoryStore();

    const result = await indexDocument(
      { embedding, store },
      { userScope: { userId: "" }, source: "document", sourceId: "doc-1", text: "texto\n" },
    );

    expect(result).toMatchObject({ ok: false, error: { code: "invalid-input" } });
    expect(embedding.calls).toEqual([]);
    expect(store.rows()).toEqual([]);
  });

  it("o adaptador síncrono indexa na hora da chamada", async () => {
    const store = createMemoryStore();
    const job = createSyncIndexingJob({ embedding: createFakeEmbedding(), store });

    const result = await job.enqueue({
      userScope: scope,
      source: "personal-context",
      sourceId: "goal-1",
      text: "meta\n",
    });

    expect(result).toEqual({ ok: true, value: undefined });
    expect(store.rows()).toHaveLength(1);
  });

  it("embute em lotes de no máximo 32 chunks e grava todos", async () => {
    const embedding = createFakeEmbedding();
    const store = createMemoryStore();
    const text = Array.from({ length: 70 }, () => "x".repeat(990)).join("\n") + "\n";

    const result = await indexDocument(
      { embedding, store },
      { userScope: scope, source: "document", sourceId: "doc-1", text },
    );

    expect(result).toEqual({ ok: true, value: { chunks: 70 } });
    expect(embedding.calls.map((batch) => batch.length)).toEqual([32, 32, 6]);
    expect(store.rows()).toHaveLength(70);
  });

  it("falha ao gravar a reindexação mantém o índice anterior", async () => {
    const store = createMemoryStore();
    await indexDocument(
      { embedding: createFakeEmbedding(), store },
      { userScope: scope, source: "document", sourceId: "doc-1", text: "versão antiga\n" },
    );
    const failingStore = {
      ...store,
      replaceBySource: async () => ({
        ok: false as const,
        error: { code: "store-failure" as const, message: "Falha ao acessar o índice vetorial." },
      }),
    };

    const result = await indexDocument(
      { embedding: createFakeEmbedding(), store: failingStore },
      { userScope: scope, source: "document", sourceId: "doc-1", text: "versão nova\n" },
    );

    expect(result).toMatchObject({ ok: false, error: { code: "store-failure" } });
    expect(store.rows().map((row) => row.text)).toEqual(["versão antiga\n"]);
  });

  it("retorna erro de embedding com resposta sem vetor para um chunk", async () => {
    const broken: EmbeddingPort = {
      model: "fake-embed",
      dimensions: 2,
      async embed() {
        return { ok: true, value: [] };
      },
    };

    const result = await indexDocument(
      { embedding: broken, store: createMemoryStore() },
      { userScope: scope, source: "document", sourceId: "doc-1", text: "texto\n" },
    );

    expect(result).toMatchObject({ ok: false, error: { code: "embedding-invalid-response" } });
  });
});
