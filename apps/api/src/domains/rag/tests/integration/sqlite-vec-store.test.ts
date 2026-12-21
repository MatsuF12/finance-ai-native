import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createSyncIndexingJob } from "@/domains/rag/adapters/sync-indexing-job";
import { openSqliteVecStore, type SqliteVecStore } from "@/domains/rag/adapters/sqlite-vec-store";
import { searchChunks } from "@/domains/rag/search";
import { createFakeEmbedding } from "@/domains/rag/tests/support/fakes";

function openOrThrow(path: string, dimensions: number, model = "fake-embed"): SqliteVecStore {
  const result = openSqliteVecStore({ path, model, dimensions });
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

describe("sqlite-vec store", () => {
  let store: SqliteVecStore;

  beforeEach(() => {
    store = openOrThrow(":memory:", 2);
  });

  afterEach(() => {
    store.close();
  });

  it("busca de um usuário não retorna chunks de outro, mesmo com vetor idêntico", async () => {
    await store.upsertChunks({ userId: "user-1" }, "document", [
      { sourceId: "doc-1", index: 0, text: "dados do um", vector: [1, 0] },
    ]);
    await store.upsertChunks({ userId: "user-2" }, "document", [
      { sourceId: "doc-2", index: 0, text: "dados do dois", vector: [1, 0] },
    ]);

    const first = await store.search({ userId: "user-1" }, { vector: [1, 0], limit: 10 });
    const second = await store.search({ userId: "user-2" }, { vector: [1, 0], limit: 10 });

    expect(first.ok && first.value.map((hit) => hit.text)).toEqual(["dados do um"]);
    expect(second.ok && second.value.map((hit) => hit.text)).toEqual(["dados do dois"]);
  });

  it("deleteBySource remove só a fonte do usuário informado", async () => {
    await store.upsertChunks({ userId: "user-1" }, "document", [
      { sourceId: "doc-1", index: 0, text: "um", vector: [1, 0] },
    ]);
    await store.upsertChunks({ userId: "user-2" }, "document", [
      { sourceId: "doc-1", index: 0, text: "dois", vector: [1, 0] },
    ]);

    await store.deleteBySource({ userId: "user-1" }, "document", "doc-1");

    const remaining = await store.search({ userId: "user-2" }, { vector: [1, 0], limit: 10 });
    const gone = await store.search({ userId: "user-1" }, { vector: [1, 0], limit: 10 });
    expect(remaining.ok && remaining.value.map((hit) => hit.text)).toEqual(["dois"]);
    expect(gone.ok && gone.value).toEqual([]);
  });

  it("filtra por fontes e ordena por distância", async () => {
    await store.upsertChunks({ userId: "user-1" }, "document", [
      { sourceId: "doc-1", index: 0, text: "longe", vector: [0, 1] },
    ]);
    await store.upsertChunks({ userId: "user-1" }, "transaction", [
      { sourceId: "tx-1", index: 0, text: "perto", vector: [1, 0] },
    ]);

    const all = await store.search({ userId: "user-1" }, { vector: [1, 0], limit: 10 });
    const onlyDocs = await store.search({ userId: "user-1" }, { vector: [1, 0], limit: 10, sources: ["document"] });

    expect(all.ok && all.value.map((hit) => hit.text)).toEqual(["perto", "longe"]);
    expect(onlyDocs.ok && onlyDocs.value.map((hit) => hit.source)).toEqual(["document"]);
  });

  it("replaceBySource troca os chunks da fonte pelos novos", async () => {
    await store.upsertChunks({ userId: "user-1" }, "document", [
      { sourceId: "doc-1", index: 0, text: "antigo", vector: [1, 0] },
    ]);

    const result = await store.replaceBySource({ userId: "user-1" }, "document", "doc-1", [
      { sourceId: "doc-1", index: 0, text: "novo", vector: [1, 0] },
    ]);
    const search = await store.search({ userId: "user-1" }, { vector: [1, 0], limit: 5 });

    expect(result).toEqual({ ok: true, value: undefined });
    expect(search.ok && search.value.map((hit) => hit.text)).toEqual(["novo"]);
  });

  it("replaceBySource com vetor de outra dimensão mantém os chunks anteriores", async () => {
    await store.upsertChunks({ userId: "user-1" }, "document", [
      { sourceId: "doc-1", index: 0, text: "antigo", vector: [1, 0] },
    ]);

    const result = await store.replaceBySource({ userId: "user-1" }, "document", "doc-1", [
      { sourceId: "doc-1", index: 0, text: "novo", vector: [1, 0, 0] },
    ]);
    const search = await store.search({ userId: "user-1" }, { vector: [1, 0], limit: 5 });

    expect(result).toMatchObject({ ok: false, error: { code: "embedding-dimension-mismatch" } });
    expect(search.ok && search.value.map((hit) => hit.text)).toEqual(["antigo"]);
  });

  it("recusa vetor com dimensão diferente do índice e não grava nada", async () => {
    const result = await store.upsertChunks({ userId: "user-1" }, "document", [
      { sourceId: "doc-1", index: 0, text: "ruim", vector: [1, 0, 0] },
    ]);
    const search = await store.search({ userId: "user-1" }, { vector: [1, 0], limit: 5 });

    expect(result).toMatchObject({ ok: false, error: { code: "embedding-dimension-mismatch" } });
    expect(search.ok && search.value).toEqual([]);
  });

  it("recusa escopo vazio em todas as operações", async () => {
    const write = await store.upsertChunks({ userId: "" }, "document", []);
    const search = await store.search({ userId: "" }, { vector: [1, 0], limit: 5 });

    expect(write).toMatchObject({ ok: false, error: { code: "invalid-input" } });
    expect(search).toMatchObject({ ok: false, error: { code: "invalid-input" } });
  });
});

describe("sqlite-vec store em arquivo", () => {
  let directory: string;

  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), "rag-store-"));
  });

  afterEach(() => {
    rmSync(directory, { recursive: true, force: true });
  });

  it("mantém os dados ao reabrir e rejeita outra dimensão ou modelo", async () => {
    const path = join(directory, "nested", "rag.sqlite");
    const first = openOrThrow(path, 2);
    await first.upsertChunks({ userId: "user-1" }, "document", [
      { sourceId: "doc-1", index: 0, text: "persistido", vector: [1, 0] },
    ]);
    first.close();

    const reopened = openOrThrow(path, 2);
    const hits = await reopened.search({ userId: "user-1" }, { vector: [1, 0], limit: 5 });
    reopened.close();

    expect(hits.ok && hits.value.map((hit) => hit.text)).toEqual(["persistido"]);
    expect(openSqliteVecStore({ path, model: "fake-embed", dimensions: 3 })).toMatchObject({
      ok: false,
      error: { code: "index-mismatch" },
    });
    expect(openSqliteVecStore({ path, model: "outro-modelo", dimensions: 2 })).toMatchObject({
      ok: false,
      error: { code: "index-mismatch" },
    });
  });

  it("fluxo completo: indexa dois usuários com o mesmo texto e busca isolado", async () => {
    const store = openOrThrow(":memory:", 2);
    const embedding = createFakeEmbedding(2);
    const job = createSyncIndexingJob({ embedding, store });

    await job.enqueue({
      userScope: { userId: "user-1" },
      source: "document",
      sourceId: "doc-1",
      text: "extrato de março\n",
    });
    await job.enqueue({
      userScope: { userId: "user-2" },
      source: "document",
      sourceId: "doc-1",
      text: "extrato de março\n",
    });

    const result = await searchChunks(
      { embedding, store, activeDocumentIds: async (_userId, ids) => ids },
      { userId: "user-1" },
      { query: "extrato", limit: 10 },
    );
    store.close();

    expect(result.ok && result.value).toEqual([
      { source: "document", sourceId: "doc-1", index: 0, text: "extrato de março\n", distance: expect.any(Number) },
    ]);
  });
});
