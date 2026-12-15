import { afterEach, describe, expect, it, vi } from "vitest";
import { createInferenceProvider } from "@/app/inference/inference-provider.factory";
import { createEnv, createFakeAi, createFakeFetch, promptBody } from "@/app/tests/support/fakes.support";

const PRODUCTION_MODEL = "@cf/zai-org/glm-4.7-flash";
const DEVELOPMENT_MODEL = "qwen2.5:14b";
const OLLAMA_URL = "http://ollama.test:11434";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("FS-23 model per environment", () => {
  it("development uses Qwen 2.5 14B via Ollama", async () => {
    const { calls, fakeFetch } = createFakeFetch();
    vi.stubGlobal("fetch", fakeFetch);
    const provider = createInferenceProvider(createEnv({ ENVIRONMENT: "development", OLLAMA_BASE_URL: OLLAMA_URL }));

    const response = await provider.generate(promptBody("oi"));

    expect(response).toEqual({ text: "ok" });
    expect(calls).toEqual([
      {
        url: `${OLLAMA_URL}/api/chat`,
        body: { model: DEVELOPMENT_MODEL, messages: [{ role: "user", content: "oi" }], stream: false },
      },
    ]);
  });

  it("production uses GLM 4.7 Flash on Workers AI", async () => {
    const ai = createFakeAi();
    const provider = createInferenceProvider(
      createEnv({ AI: ai, ENVIRONMENT: "production", WORKERS_AI_MODEL: PRODUCTION_MODEL }),
    );

    await provider.generate(promptBody("oi"));

    expect(ai.calls.map((call) => call.model)).toEqual([PRODUCTION_MODEL]);
  });

  it("negative: production uses Qwen, or development uses GLM, the config fails", () => {
    expect(() =>
      createInferenceProvider(createEnv({ ENVIRONMENT: "production", WORKERS_AI_MODEL: DEVELOPMENT_MODEL })),
    ).toThrow("Workers AI must run");
    expect(() =>
      createInferenceProvider(
        createEnv({
          ENVIRONMENT: "development",
          OLLAMA_BASE_URL: OLLAMA_URL,
          OLLAMA_MODEL: PRODUCTION_MODEL,
        }),
      ),
    ).toThrow("Ollama must run");
  });

  it("mixed config fails: production with Ollama settings, or missing model", () => {
    expect(() =>
      createInferenceProvider(
        createEnv({
          ENVIRONMENT: "production",
          WORKERS_AI_MODEL: PRODUCTION_MODEL,
          OLLAMA_MODEL: DEVELOPMENT_MODEL,
        }),
      ),
    ).toThrow("Production must not configure Ollama");
    expect(() => createInferenceProvider(createEnv({ ENVIRONMENT: "production" }))).toThrow(
      "WORKERS_AI_MODEL is required",
    );
  });
});
