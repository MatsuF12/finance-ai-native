import { afterEach, describe, expect, it, vi } from "vitest";
import { QuotaExhaustedError, type InferenceProvider } from "@/domains/ai";
import { FallbackProvider, WorkersAiProvider } from "@/infra";
import type { Env } from "@/shared";
import worker from "@/app";
import { createInferenceProvider } from "@/app/inference/inference-provider.factory";
import { handleInfer } from "@/app/routes/infer.route";
import {
  TEST_WORKER_SECRET,
  createEnv,
  createFakeAi,
  createQuotaExhaustedAi,
  createQuotaOnceAi,
  promptBody,
} from "@/app/tests/support/fakes.support";

const PRODUCTION_MODEL = "@cf/zai-org/glm-4.7-flash";

function productionEnv(overrides: Partial<Env> = {}): Env {
  return createEnv({
    ENVIRONMENT: "production",
    WORKERS_AI_MODEL: PRODUCTION_MODEL,
    WORKER_SHARED_SECRET: TEST_WORKER_SECRET,
    ...overrides,
  });
}

function inferRequest(body: unknown, secret: string | null = TEST_WORKER_SECRET): Request {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (secret !== null) headers["x-worker-secret"] = secret;
  return new Request("https://worker.test/infer", {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
}

function providerReturning(text: string): InferenceProvider {
  return { generate: async () => ({ text }) };
}

function providerFailingWithQuota(): InferenceProvider {
  return {
    generate: async () => {
      throw new QuotaExhaustedError("primary");
    },
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("FS-01 inference routing", () => {
  it("production POST /infer routes through Workers AI and never fetches a local host", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const ai = createFakeAi();

    const response = await worker.fetch(inferRequest(promptBody("Quanto gastei?")), productionEnv({ AI: ai }));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ text: "ok" });
    expect(ai.calls).toEqual([
      {
        model: PRODUCTION_MODEL,
        input: { messages: [{ role: "user", content: "Quanto gastei?" }], temperature: 0 },
      },
    ]);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("POST /infer rejects a missing or invalid body with 400", async () => {
    const invalid = await worker.fetch(inferRequest(promptBody("   ")), productionEnv());
    const missing = await worker.fetch(
      new Request("https://worker.test/infer", {
        method: "POST",
        headers: { "x-worker-secret": TEST_WORKER_SECRET },
      }),
      productionEnv(),
    );

    expect(invalid.status).toBe(400);
    expect(missing.status).toBe(400);
  });

  it("POST /infer without x-worker-secret returns 401", async () => {
    const ai = createFakeAi();

    const response = await worker.fetch(inferRequest(promptBody("oi"), null), productionEnv({ AI: ai }));

    expect(response.status).toBe(401);
    expect(ai.calls).toHaveLength(0);
  });

  it("POST /infer with a wrong x-worker-secret returns 401", async () => {
    const ai = createFakeAi();

    const response = await worker.fetch(inferRequest(promptBody("oi"), "wrong-secret"), productionEnv({ AI: ai }));

    expect(response.status).toBe(401);
    expect(ai.calls).toHaveLength(0);
  });

  it("POST /infer with the right x-worker-secret passes", async () => {
    const response = await worker.fetch(inferRequest(promptBody("oi")), productionEnv());

    expect(response.status).toBe(200);
  });

  it("POST /infer returns 401 when WORKER_SHARED_SECRET is not configured", async () => {
    const response = await worker.fetch(
      inferRequest(promptBody("oi")),
      productionEnv({ WORKER_SHARED_SECRET: undefined }),
    );

    expect(response.status).toBe(401);
  });

  it("negative: production config resolving to localhost or Ollama fails", () => {
    expect(() => createInferenceProvider(productionEnv({ OLLAMA_BASE_URL: "http://localhost:11434" }))).toThrow(
      "Production must not configure Ollama",
    );
    expect(() => createInferenceProvider(productionEnv({ FALLBACK_PROVIDER: "ollama" }))).toThrow(
      "Production fallback must not be Ollama",
    );
  });

  it("quota exhausted (Workers AI error code 3036) surfaces as QuotaExhaustedError", async () => {
    const provider = new WorkersAiProvider(createQuotaExhaustedAi(), PRODUCTION_MODEL);

    await expect(provider.generate(promptBody("oi"))).rejects.toBeInstanceOf(QuotaExhaustedError);
  });

  it("an error that only mentions 3036 in its message is not a quota error", async () => {
    const ai = {
      async run(): Promise<unknown> {
        throw new Error("upstream returned 3036 in a message");
      },
    };
    const provider = new WorkersAiProvider(ai, PRODUCTION_MODEL);

    await expect(provider.generate(promptBody("oi"))).rejects.not.toBeInstanceOf(QuotaExhaustedError);
  });

  it("quota exhausted with FALLBACK_PROVIDER set in env: the fallback handles the request", async () => {
    const env = productionEnv({ AI: createQuotaOnceAi(), FALLBACK_PROVIDER: "workers-ai" });

    const response = await worker.fetch(inferRequest(promptBody("oi")), env);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ text: "ok" });
  });

  it("quota exhausted with a fallback set: the fallback handles the request", async () => {
    const provider = new FallbackProvider(providerFailingWithQuota(), providerReturning("from fallback"));

    const response = await handleInfer(inferRequest(promptBody("oi")), provider);

    expect(await response.json()).toEqual({ text: "from fallback" });
  });

  it("errors other than quota are not sent to the fallback", async () => {
    const failing: InferenceProvider = {
      generate: async () => {
        throw new Error("network down");
      },
    };
    const provider = new FallbackProvider(failing, providerReturning("should not run"));

    await expect(provider.generate(promptBody("oi"))).rejects.toThrow("network down");
  });
});
