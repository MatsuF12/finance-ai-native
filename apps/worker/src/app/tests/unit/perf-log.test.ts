import { afterEach, describe, expect, it, vi } from "vitest";
import worker from "@/app";
import { createInferenceProvider } from "@/app/inference/inference-provider.factory";
import { normalizeRoute, resolveRequestId } from "@/app/perf/perf-log.util";
import type { OllamaCallPerf } from "@/infra";
import { TEST_WORKER_SECRET, createEnv, createFakeFetch, promptBody } from "@/app/tests/support/fakes.support";

const VALID_UUID_V4 = "3f1c2b9e-8a7d-4e6f-9b0a-1c2d3e4f5a6b";
const UUID_V1 = "1b9d6bcd-bbfd-11ec-8422-0242ac120002";
const UUID_V4_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const OLLAMA_URL = "http://ollama.test:11434";
const DEVELOPMENT_ENV = { ENVIRONMENT: "development" as const, OLLAMA_BASE_URL: OLLAMA_URL, PERF_LOGS: "1" };
const PRODUCTION_ENV = { ENVIRONMENT: "production" as const, PERF_LOGS: "1" };

const SENTINEL_PROMPT = "sentinel-prompt-4f2a";
const SENTINEL_REPLY = "sentinel-reply-6e0d";
const SENTINEL_SECRET = "sentinel-secret-9d1c";
const SENTINEL_PATH = "sentinel-path-8b3e";
const SENTINEL_QUERY = "sentinel-query-2a7f";
const SENTINEL_CONFIG = "sentinel-config-1c9b";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("PERF_LOGS instrumentation", () => {
  it("keeps a valid UUID v4 request id and generates one for anything else", () => {
    expect(resolveRequestId(VALID_UUID_V4)).toBe(VALID_UUID_V4);
    expect(resolveRequestId(UUID_V1)).toMatch(UUID_V4_PATTERN);
    expect(resolveRequestId("not-a-uuid")).toMatch(UUID_V4_PATTERN);
    expect(resolveRequestId(null)).toMatch(UUID_V4_PATTERN);
  });

  it("normalizes dynamic paths to one label so ids and tokens never reach the log", () => {
    expect(normalizeRoute("/infer")).toBe("/infer");
    expect(normalizeRoute("/budget/3f1c2b9e/close")).toBe("unmatched");
  });

  it("echoes the request id and logs the request without query string or body", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});

    const response = await worker.fetch(
      new Request("https://worker.test/health?token=abc", { headers: { "x-request-id": VALID_UUID_V4 } }),
      createEnv(DEVELOPMENT_ENV),
    );

    expect(response.headers.get("x-request-id")).toBe(VALID_UUID_V4);
    expect(perfLines(log.mock.calls)).toEqual([
      {
        message: "perf request",
        request_id: VALID_UUID_V4,
        method: "GET",
        route: "/health",
        status: 200,
        duration_ms: expect.any(Number),
      },
    ]);
    expect(JSON.stringify(log.mock.calls)).not.toContain("token=abc");
  });

  it("stays silent and adds no header when PERF_LOGS is not 1", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});

    const response = await worker.fetch(new Request("https://worker.test/health"), createEnv());

    expect(response.headers.get("x-request-id")).toBeNull();
    expect(perfLines(log.mock.calls)).toEqual([]);
  });

  it("production with PERF_LOGS=1 adds no header and emits no perf log", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    const env = createEnv({
      ...PRODUCTION_ENV,
      WORKER_SHARED_SECRET: TEST_WORKER_SECRET,
      WORKERS_AI_MODEL: "@cf/zai-org/glm-4.7-flash",
    });

    const health = await worker.fetch(new Request("https://worker.test/health"), env);
    const infer = await worker.fetch(inferRequest("oi"), env);

    expect(health.status).toBe(200);
    expect(infer.status).toBe(200);
    expect(health.headers.get("x-request-id")).toBeNull();
    expect(infer.headers.get("x-request-id")).toBeNull();
    expect(log.mock.calls).toEqual([]);
  });

  it("a configuration failure is logged as status 500 with a fixed code, never the raw error", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const env = createEnv({ ...DEVELOPMENT_ENV, OLLAMA_BASE_URL: undefined, WORKER_SHARED_SECRET: TEST_WORKER_SECRET });

    const response = await worker.fetch(inferRequest(SENTINEL_PROMPT), env);

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "internal_error" });
    expect(perfLines(log.mock.calls)).toEqual([
      expect.objectContaining({ route: "/infer", method: "POST", status: 500, error: "internal_error" }),
    ]);
    expect(error.mock.calls.map((args) => String(args[0]))).toEqual([
      JSON.stringify({ message: "inference misconfigured", error_code: "inference_setup_failed" }),
    ]);
  });

  it("logs Ollama call time, load, prompt eval and inference ms converted from ns fields", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    vi.stubGlobal(
      "fetch",
      createFakeFetch({
        message: { content: "ok" },
        total_duration: 2_500_000_000,
        load_duration: 1_200_000,
        prompt_eval_duration: 300_000_000,
        eval_duration: 40_000_000,
      }).fakeFetch,
    );

    const env = createEnv({ ...DEVELOPMENT_ENV, WORKER_SHARED_SECRET: TEST_WORKER_SECRET });

    const response = await worker.fetch(inferRequest("oi"), env);

    expect(response.status).toBe(200);
    expect(perfLines(log.mock.calls)).toEqual([
      expect.objectContaining({
        route: "/infer",
        status: 200,
        ollama: {
          outcome: "ok",
          call_ms: expect.any(Number),
          total_ms: 2500,
          load_ms: 1,
          prompt_eval_ms: 300,
          inference_ms: 40,
        },
      }),
    ]);
  });

  it("reports an Ollama timeout as outcome timeout and still rethrows it", async () => {
    vi.stubGlobal("fetch", async () => {
      throw new DOMException("upstream timed out", "TimeoutError");
    });
    const calls: OllamaCallPerf[] = [];
    const provider = createInferenceProvider(createEnv(DEVELOPMENT_ENV), (call) => calls.push(call));

    await expect(provider.generate(promptBody("oi"))).rejects.toThrow("upstream timed out");
    expect(calls).toEqual([{ outcome: "timeout", call_ms: expect.any(Number) }]);
  });

  it("sentinel: no prompt, reply, secret, path, query or config value reaches console output", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", createFakeFetch({ message: { content: SENTINEL_REPLY } }).fakeFetch);
    const env = createEnv({
      ...DEVELOPMENT_ENV,
      OLLAMA_BASE_URL: `${OLLAMA_URL}/${SENTINEL_PATH}`,
      WORKER_SHARED_SECRET: SENTINEL_SECRET,
    });

    const ok = await worker.fetch(inferRequest(SENTINEL_PROMPT, SENTINEL_SECRET), env);
    const notFound = await worker.fetch(new Request(`https://worker.test/${SENTINEL_PATH}?q=${SENTINEL_QUERY}`), env);
    const wrongSecret = await worker.fetch(inferRequest(SENTINEL_PROMPT, `wrong-${SENTINEL_SECRET}`), env);
    const badConfig = await worker.fetch(
      inferRequest(SENTINEL_PROMPT, SENTINEL_SECRET),
      createEnv({
        ...DEVELOPMENT_ENV,
        OLLAMA_BASE_URL: `not-a-url-${SENTINEL_CONFIG}`,
        WORKER_SHARED_SECRET: SENTINEL_SECRET,
      }),
    );

    expect([ok.status, notFound.status, wrongSecret.status, badConfig.status]).toEqual([200, 404, 401, 500]);
    expect(perfLines(log.mock.calls)).toHaveLength(4);
    const output = [...log.mock.calls, ...error.mock.calls].map((args) => args.map(String).join(" ")).join("\n");
    for (const sentinel of [
      SENTINEL_PROMPT,
      SENTINEL_REPLY,
      SENTINEL_SECRET,
      SENTINEL_PATH,
      SENTINEL_QUERY,
      SENTINEL_CONFIG,
    ]) {
      expect(output).not.toContain(sentinel);
    }
  });
});

function inferRequest(prompt: string, secret = TEST_WORKER_SECRET): Request {
  return new Request("https://worker.test/infer", {
    method: "POST",
    headers: { "content-type": "application/json", "x-worker-secret": secret },
    body: JSON.stringify(promptBody(prompt)),
  });
}

function perfLines(calls: unknown[][]): unknown[] {
  return calls
    .map((args) => JSON.parse(String(args[0])) as { message?: unknown })
    .filter((line) => line.message === "perf request");
}
