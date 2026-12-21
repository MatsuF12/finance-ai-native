import { afterEach, describe, expect, it, vi } from "vitest";
import worker from "@/app";
import { callApiRoute } from "@/app/scheduled/call-api-route";
import { createEnv } from "@/app/tests/support/fakes.support";

const SECRET = "test-cron-secret";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function okFetch(calls: { url: string; init?: RequestInit }[]) {
  return async (input: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(input), init });
    return Response.json({});
  };
}

describe("cron API route configuration", () => {
  it("rejects a plain HTTP API origin in production, before any call", async () => {
    const calls: string[] = [];
    const fakeFetch = async (input: string | URL | Request) => {
      calls.push(String(input));
      return Response.json({});
    };
    const env = createEnv({ ENVIRONMENT: "production", API_BASE_URL: "http://api.test", CRON_SECRET: SECRET });

    await expect(callApiRoute(env, "budget close", "/budget/close", fakeFetch)).rejects.toThrow("must be HTTPS");
    expect(calls).toHaveLength(0);
  });

  it("accepts HTTP only for localhost in development", async () => {
    const calls: { url: string; init?: RequestInit }[] = [];
    const local = createEnv({ ENVIRONMENT: "development", API_BASE_URL: "http://localhost:3000", CRON_SECRET: SECRET });
    const remote = createEnv({ ENVIRONMENT: "development", API_BASE_URL: "http://api.test", CRON_SECRET: SECRET });

    await callApiRoute(local, "budget close", "/budget/close", okFetch(calls));
    await expect(callApiRoute(remote, "budget close", "/budget/close", okFetch(calls))).rejects.toThrow(
      "must be HTTPS",
    );
    expect(calls.map((call) => call.url)).toEqual(["http://localhost:3000/budget/close"]);
  });

  it("keeps a path prefix on the API origin and trims a trailing slash", async () => {
    const calls: { url: string; init?: RequestInit }[] = [];
    const env = createEnv({ API_BASE_URL: "https://api.test/v1/", CRON_SECRET: SECRET });

    await callApiRoute(env, "budget close", "/budget/close", okFetch(calls));

    expect(calls.map((call) => call.url)).toEqual(["https://api.test/v1/budget/close"]);
  });

  it("sends a timeout signal with every cron call", async () => {
    const calls: { url: string; init?: RequestInit }[] = [];
    const env = createEnv({ API_BASE_URL: "https://api.test", CRON_SECRET: SECRET });

    await callApiRoute(env, "budget close", "/budget/close", okFetch(calls));

    expect(calls[0]?.init?.signal).toBeInstanceOf(AbortSignal);
  });

  it("a cron run with an invalid API origin logs the job and the reason, never the secret", async () => {
    vi.stubGlobal("fetch", okFetch([]));
    const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const env = createEnv({ ENVIRONMENT: "production", API_BASE_URL: "http://api.test", CRON_SECRET: SECRET });

    await worker.scheduled({} as ScheduledController, env);

    const lines = logged.mock.calls.map((call) => String(call[0]));
    expect(lines).toHaveLength(2);
    expect(lines.every((line) => !line.includes(SECRET))).toBe(true);
    expect(JSON.parse(lines[0] ?? "{}")).toMatchObject({ message: "cron job failed", job: "budget close" });
  });
});

describe("POST /infer misconfiguration", () => {
  it("answers 500 with a structured log when the inference config is invalid", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const env = createEnv({ ENVIRONMENT: "production", WORKER_SHARED_SECRET: SECRET });
    const request = new Request("https://worker.test/infer", {
      method: "POST",
      headers: { "content-type": "application/json", "x-worker-secret": SECRET },
      body: JSON.stringify({ messages: [{ role: "user", content: "oi" }] }),
    });

    const response = await worker.fetch(request, env);

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "internal_error" });
    expect(logged).toHaveBeenCalledWith(expect.stringContaining('"message":"inference misconfigured"'));
  });
});
