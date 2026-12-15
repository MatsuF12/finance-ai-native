import { describe, expect, it } from "vitest";
import worker from "@/app";
import type { Env, WorkersAiBinding } from "@/shared";
import { TEST_WORKER_SECRET, createEnv, createQuotaExhaustedAi, promptBody } from "@/app/tests/support/fakes.support";

const PRODUCTION_MODEL = "@cf/zai-org/glm-4.7-flash";

function productionEnv(ai: WorkersAiBinding): Env {
  return createEnv({
    AI: ai,
    ENVIRONMENT: "production",
    WORKERS_AI_MODEL: PRODUCTION_MODEL,
    WORKER_SHARED_SECRET: TEST_WORKER_SECRET,
  });
}

function timingOutAi(): WorkersAiBinding {
  return {
    async run() {
      throw new DOMException("upstream timed out", "TimeoutError");
    },
  };
}

function brokenAi(): WorkersAiBinding {
  return {
    async run() {
      throw new Error("unexpected binding failure");
    },
  };
}

function inferRequest(): Request {
  return new Request("https://worker.test/infer", {
    method: "POST",
    headers: { "content-type": "application/json", "x-worker-secret": TEST_WORKER_SECRET },
    body: JSON.stringify(promptBody("Quanto gastei?")),
  });
}

describe("FS-33 inference error status", () => {
  it("a timeout or model failure is answered 503, so the API can retry it", async () => {
    const response = await worker.fetch(inferRequest(), productionEnv(timingOutAi()));

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "unavailable" });
  });

  it("an unexpected internal error is answered 500, not 503, so the API does not retry it", async () => {
    const response = await worker.fetch(inferRequest(), productionEnv(brokenAi()));

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "internal_error" });
  });

  it("an exhausted quota is answered 429, which the API does not retry", async () => {
    const response = await worker.fetch(inferRequest(), productionEnv(createQuotaExhaustedAi()));

    expect(response.status).toBe(429);
    expect(await response.json()).toEqual({ error: "quota_exhausted" });
  });

  it("FS-33 negative test: a failed inference is never answered as success", async () => {
    const response = await worker.fetch(inferRequest(), productionEnv(timingOutAi()));

    expect(response.ok).toBe(false);
    expect(await response.json()).not.toHaveProperty("text");
  });
});
