import { describe, expect, expectTypeOf, it } from "vitest";
import { searchChunks } from "@/domains/rag/search";
import type { TenantScope } from "@/domains/rag/rag.types";
import { createFakeEmbedding, createMemoryStore } from "@/domains/rag/tests/support/fakes";

async function seeded() {
  const embedding = createFakeEmbedding();
  const store = createMemoryStore();
  await store.upsertChunks({ userId: "user-1" }, "document", [
    { sourceId: "doc-a", index: 0, text: "extrato do usuário um", vector: [1, 1] },
  ]);
  await store.upsertChunks({ userId: "user-2" }, "document", [
    { sourceId: "doc-b", index: 0, text: "extrato do usuário dois", vector: [1, 1] },
  ]);
  await store.upsertChunks({ userId: "user-1" }, "transaction", [
    { sourceId: "tx-1", index: 0, text: "mercado", vector: [1, 1] },
  ]);
  return { deps: { embedding, store, activeDocumentIds: async (_userId: string, ids: string[]) => ids }, embedding };
}

describe("searchChunks", () => {
  it("retorna só chunks do usuário informado", async () => {
    const { deps } = await seeded();

    const result = await searchChunks(deps, { userId: "user-2" }, { query: "extrato", limit: 10 });

    expect(result.ok && result.value.map((hit) => hit.text)).toEqual(["extrato do usuário dois"]);
  });

  it("não devolve documento que não está entre os imports ativos", async () => {
    const { deps } = await seeded();
    const onlyTransactions = { ...deps, activeDocumentIds: async () => [] };

    const result = await searchChunks(onlyTransactions, { userId: "user-1" }, { query: "x", limit: 10 });

    expect(result.ok && result.value.map((hit) => hit.source)).toEqual(["transaction"]);
  });

  it("sem consulta de imports ativos, não devolve documentos", async () => {
    const { deps } = await seeded();
    const withoutPort = { embedding: deps.embedding, store: deps.store };

    const result = await searchChunks(withoutPort, { userId: "user-1" }, { query: "x", limit: 10 });

    expect(result.ok && result.value.map((hit) => hit.source)).toEqual(["transaction"]);
  });

  it("filtra por fonte quando sources é informado", async () => {
    const { deps } = await seeded();

    const result = await searchChunks(deps, { userId: "user-1" }, { query: "x", limit: 10, sources: ["transaction"] });

    expect(result.ok && result.value.map((hit) => ({ source: hit.source, sourceId: hit.sourceId }))).toEqual([
      { source: "transaction", sourceId: "tx-1" },
    ]);
  });

  it("rejeita escopo ausente ou vazio em runtime, sem chamar embedding", async () => {
    const { deps, embedding } = await seeded();

    const missing = await searchChunks(deps, undefined as unknown as TenantScope, { query: "x", limit: 5 });
    const empty = await searchChunks(deps, { userId: "" }, { query: "x", limit: 5 });

    expect(missing).toMatchObject({ ok: false, error: { code: "invalid-input" } });
    expect(empty).toMatchObject({ ok: false, error: { code: "invalid-input" } });
    expect(embedding.calls).toEqual([]);
  });

  it("userScope é o segundo parâmetro obrigatório, do tipo TenantScope", () => {
    expectTypeOf(searchChunks).parameter(1).toEqualTypeOf<TenantScope>();
  });

  it("valida o limite de resultados", async () => {
    const { deps } = await seeded();

    expect(await searchChunks(deps, { userId: "user-1" }, { query: "x", limit: 0 })).toMatchObject({ ok: false });
    expect(await searchChunks(deps, { userId: "user-1" }, { query: "x", limit: 21 })).toMatchObject({ ok: false });
  });

  it("rejeita consulta vazia", async () => {
    const { deps } = await seeded();

    expect(await searchChunks(deps, { userId: "user-1" }, { query: "   ", limit: 5 })).toMatchObject({
      ok: false,
      error: { code: "invalid-input" },
    });
  });
});
