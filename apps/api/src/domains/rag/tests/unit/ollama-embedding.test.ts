import { describe, expect, it } from "vitest";
import { createOllamaEmbedding } from "@/domains/rag/adapters/ollama-embedding";

const config = { baseUrl: "http://localhost:11434", model: "nomic-embed-text", dimensions: 2, timeoutMs: 1000 };

interface RecordedCall {
  url: string;
  body: unknown;
}

function fakeFetch(respond: () => Response | Promise<Response>) {
  const calls: RecordedCall[] = [];
  const fetchImpl = (async (input: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(input), body: JSON.parse(String(init?.body)) });
    return respond();
  }) as typeof fetch;
  return { fetchImpl, calls };
}

function json(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), { status, headers: { "content-type": "application/json" } });
}

describe("createOllamaEmbedding", () => {
  it("envia modelo e textos para /api/embed e devolve os vetores", async () => {
    const { fetchImpl, calls } = fakeFetch(() =>
      json({
        embeddings: [
          [1, 2],
          [3, 4],
        ],
      }),
    );
    const embedding = createOllamaEmbedding(config, fetchImpl);
    if (!embedding.ok) throw new Error("config should be valid");

    const result = await embedding.value.embed(["a", "b"]);

    expect(result).toEqual({
      ok: true,
      value: [
        [1, 2],
        [3, 4],
      ],
    });
    expect(calls).toEqual([
      { url: "http://localhost:11434/api/embed", body: { model: "nomic-embed-text", input: ["a", "b"] } },
    ]);
    expect(embedding.value.model).toBe("nomic-embed-text");
    expect(embedding.value.dimensions).toBe(2);
  });

  it("lista vazia retorna vazio sem chamar a rede", async () => {
    const { fetchImpl, calls } = fakeFetch(() => json({ embeddings: [] }));
    const embedding = createOllamaEmbedding(config, fetchImpl);
    if (!embedding.ok) throw new Error("config should be valid");

    expect(await embedding.value.embed([])).toEqual({ ok: true, value: [] });
    expect(calls).toEqual([]);
  });

  it("resposta HTTP de erro vira embedding-unavailable", async () => {
    const { fetchImpl } = fakeFetch(() => json({ error: "model not found" }, 500));
    const embedding = createOllamaEmbedding(config, fetchImpl);
    if (!embedding.ok) throw new Error("config should be valid");

    expect(await embedding.value.embed(["a"])).toMatchObject({ ok: false, error: { code: "embedding-unavailable" } });
  });

  it("falha de rede vira embedding-unavailable", async () => {
    const { fetchImpl } = fakeFetch(() => {
      throw new TypeError("fetch failed");
    });
    const embedding = createOllamaEmbedding(config, fetchImpl);
    if (!embedding.ok) throw new Error("config should be valid");

    expect(await embedding.value.embed(["a"])).toMatchObject({ ok: false, error: { code: "embedding-unavailable" } });
  });

  it("estouro de timeout cancela a chamada e vira embedding-unavailable", async () => {
    const fetchImpl = ((_: string | URL | Request, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        const signal = init?.signal;
        if (!signal) return reject(new Error("signal ausente"));
        signal.addEventListener("abort", () => reject(signal.reason));
      })) as typeof fetch;
    const embedding = createOllamaEmbedding({ ...config, timeoutMs: 5 }, fetchImpl);
    if (!embedding.ok) throw new Error("config should be valid");

    expect(await embedding.value.embed(["a"])).toMatchObject({ ok: false, error: { code: "embedding-unavailable" } });
  });

  it("resposta fora do formato esperado vira embedding-invalid-response", async () => {
    const { fetchImpl } = fakeFetch(() => json({ data: [] }));
    const embedding = createOllamaEmbedding(config, fetchImpl);
    if (!embedding.ok) throw new Error("config should be valid");

    expect(await embedding.value.embed(["a"])).toMatchObject({
      ok: false,
      error: { code: "embedding-invalid-response" },
    });
  });

  it("quantidade de vetores diferente da de textos vira embedding-invalid-response", async () => {
    const { fetchImpl } = fakeFetch(() => json({ embeddings: [[1, 2]] }));
    const embedding = createOllamaEmbedding(config, fetchImpl);
    if (!embedding.ok) throw new Error("config should be valid");

    expect(await embedding.value.embed(["a", "b"])).toMatchObject({
      ok: false,
      error: { code: "embedding-invalid-response" },
    });
  });

  it("vetor com dimensão diferente da configuração vira embedding-dimension-mismatch", async () => {
    const { fetchImpl } = fakeFetch(() => json({ embeddings: [[1, 2, 3]] }));
    const embedding = createOllamaEmbedding(config, fetchImpl);
    if (!embedding.ok) throw new Error("config should be valid");

    expect(await embedding.value.embed(["a"])).toMatchObject({
      ok: false,
      error: { code: "embedding-dimension-mismatch" },
    });
  });

  it("configuração inválida é recusada antes de qualquer chamada", () => {
    const result = createOllamaEmbedding({ ...config, dimensions: 0 }, (() => {
      throw new Error("must not call");
    }) as typeof fetch);

    expect(result).toMatchObject({ ok: false, error: { code: "invalid-input" } });
  });
});
