import { afterEach, describe, expect, it, vi } from "vitest";
import { loadConfig } from "@/app";
import { createWorkerInference } from "@/infra/inference";
import { createPerf } from "@/infra/perf";
import { createFakeInference } from "@/app/tests/support/inference.support";
import {
  callApi,
  createAccountFor,
  createTestApp,
  TEST_WEB_ORIGIN,
  tokenFor,
  USER_A,
} from "@/app/tests/support/test-app.support";

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const CLIENT_ID = "3f2c9d1e-8a4b-4c6d-9e0f-1a2b3c4d5e6f";
const OTHER_CLIENT_ID = "0b1c2d3e-4f50-4a61-8b72-93a4b5c6d7e8";

interface Tally {
  calls: number;
  ms: number;
}

interface Line {
  event: string;
  requestId: string;
  method: string;
  route: string;
  status: number;
  ms: number;
  db: Tally;
  services: Record<string, Tally>;
  external: Record<string, Tally>;
}

describe("request trace: opt-in for local development (PERF_LOGS=1)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("stays off when the perf is disabled: no header, no CORS allowance, no line", async () => {
    const lines: string[] = [];
    const testApp = await createTestApp({ perf: createPerf({ enabled: false, write: (line) => lines.push(line) }) });

    const response = await callApi(testApp, USER_A, "GET", "/accounts");
    const preflight = await testApp.app.request("/accounts", {
      method: "OPTIONS",
      headers: {
        Origin: TEST_WEB_ORIGIN,
        "Access-Control-Request-Method": "GET",
        "Access-Control-Request-Headers": "x-request-id",
      },
    });

    expect(response.headers.get("X-Request-ID")).toBeNull();
    expect(response.headers.get("Access-Control-Expose-Headers")).toBeNull();
    expect(preflight.headers.get("Access-Control-Allow-Headers")?.toLowerCase()).not.toContain("x-request-id");
    expect(lines).toEqual([]);
  });

  it("keeps a valid client UUID v4 and replaces anything else with a generated one", async () => {
    const testApp = await createTestApp({ perf: tracedPerf([]) });

    const kept = await testApp.app.request("/health", { headers: { "X-Request-ID": CLIENT_ID } });
    expect(kept.headers.get("X-Request-ID")).toBe(CLIENT_ID);

    const rejected = ["not-a-uuid", "3f2c9d1e-8a4b-1c6d-9e0f-1a2b3c4d5e6f", "3f2c9d1e-8a4b-4c6d-7e0f-1a2b3c4d5e6f"];
    for (const header of rejected) {
      const response = await testApp.app.request("/health", { headers: { "X-Request-ID": header } });
      const generated = response.headers.get("X-Request-ID") ?? "";
      expect(generated).toMatch(UUID_V4);
      expect(generated).not.toBe(header);
    }
  });

  it("allows the header on the web origin's preflight and exposes it on responses", async () => {
    const testApp = await createTestApp({ perf: tracedPerf([]) });

    const preflight = await testApp.app.request("/accounts", {
      method: "OPTIONS",
      headers: {
        Origin: TEST_WEB_ORIGIN,
        "Access-Control-Request-Method": "GET",
        "Access-Control-Request-Headers": "x-request-id",
      },
    });
    const response = await testApp.app.request("/health", { headers: { Origin: TEST_WEB_ORIGIN } });

    expect(preflight.headers.get("Access-Control-Allow-Headers")?.toLowerCase()).toContain("x-request-id");
    expect(response.headers.get("Access-Control-Expose-Headers")).toBe("X-Request-ID");
  });

  it("writes one line per request with the route template and no data", async () => {
    const lines: string[] = [];
    const testApp = await createTestApp({ perf: tracedPerf(lines) });
    const accountId = await createAccountFor(testApp, USER_A);
    lines.length = 0;

    const response = await callApi(testApp, USER_A, "GET", `/accounts/${accountId}`);

    expect(lines).toHaveLength(1);
    const line = parse(lines);
    expect(line).toMatchObject({ event: "request", method: "GET", route: "/accounts/:id", status: 200 });
    expect(line.requestId).toMatch(UUID_V4);
    expect(response.headers.get("X-Request-ID")).toBe(line.requestId);
    expect(lines[0]).not.toContain(accountId);
    expect(lines[0]).not.toContain(USER_A);
    expect(lines[0]).not.toContain(await tokenFor(USER_A));
  });

  it("counts queries and the dashboard service without logging the month or the user", async () => {
    const lines: string[] = [];
    const testApp = await createTestApp({ perf: tracedPerf(lines) });

    const response = await callApi(testApp, USER_A, "GET", "/dashboard?competence_month=2026-12-01");

    expect(response.status).toBe(200);
    const line = parse(lines);
    expect(line).toMatchObject({ route: "/dashboard", status: 200 });
    expect(line.db.calls).toBeGreaterThan(0);
    expect(line.services).toEqual({ dashboard: { calls: 1, ms: expect.any(Number) } });
    expect(line.external).toEqual({ jwks: { calls: 1, ms: expect.any(Number) } });
    expect(lines[0]).not.toContain("2026-12-01");
    expect(lines[0]).not.toContain(USER_A);
  });

  it("keeps the lines of two concurrent requests apart by their own ids", async () => {
    const lines: string[] = [];
    const testApp = await createTestApp({ perf: tracedPerf(lines) });
    const token = await tokenFor(USER_A);
    const auth = { Authorization: `Bearer ${token}` };

    const [dashboard, accounts] = await Promise.all([
      testApp.app.request("/dashboard?competence_month=2026-12-01", {
        headers: { ...auth, "X-Request-ID": CLIENT_ID },
      }),
      testApp.app.request("/accounts", { headers: { ...auth, "X-Request-ID": OTHER_CLIENT_ID } }),
    ]);

    expect(dashboard.status).toBe(200);
    expect(accounts.status).toBe(200);
    const parsed = lines.map((text) => JSON.parse(text) as Line);
    const dashboardLine = parsed.find((line) => line.requestId === CLIENT_ID);
    const accountsLine = parsed.find((line) => line.requestId === OTHER_CLIENT_ID);
    expect(dashboardLine).toMatchObject({ route: "/dashboard", services: { dashboard: { calls: 1 } } });
    expect(accountsLine).toMatchObject({ route: "/accounts", services: {} });
    expect(parsed).toHaveLength(2);
  });

  it("logs a request that throws with its status and never the error message", async () => {
    const lines: string[] = [];
    vi.spyOn(console, "error").mockImplementation(() => {});
    const inference = { ...createFakeInference(), generate: async () => Promise.reject(new Error("secret-detail")) };
    const testApp = await createTestApp({ perf: tracedPerf(lines), inference });
    const form = new FormData();
    form.set("message", "quanto gastei?");

    const response = await testApp.app.request("/assistant/messages", {
      method: "POST",
      headers: { Authorization: `Bearer ${await tokenFor(USER_A)}` },
      body: form,
    });

    const line = parse(lines);
    expect(line).toMatchObject({ route: "/assistant/messages", status: response.status });
    expect(line.services).toEqual({ chat: { calls: 1, ms: expect.any(Number) } });
    expect(response.headers.get("X-Request-ID")).toBe(line.requestId);
    expect(lines[0]).not.toContain("secret-detail");
  });

  it("clears the failed worker call from its own request, so the next line stays clean", async () => {
    const lines: string[] = [];
    const perf = tracedPerf(lines);
    const worker = createWorkerInference({
      baseUrl: "https://worker.example.test",
      secret: "worker-secret-for-tests",
      perf,
      fetchImpl: async () => {
        throw new Error("socket-detail");
      },
    });
    const testApp = await createTestApp({ perf, inference: { ...createFakeInference(), generate: worker.generate } });
    const form = new FormData();
    form.set("message", "quanto gastei?");

    await testApp.app.request("/assistant/messages", {
      method: "POST",
      headers: { Authorization: `Bearer ${await tokenFor(USER_A)}` },
      body: form,
    });
    await callApi(testApp, USER_A, "GET", "/dashboard?competence_month=2026-12-01");

    const [chat, dashboard] = lines.map((text) => JSON.parse(text) as Line);
    expect(chat?.external.worker?.calls).toBeGreaterThanOrEqual(1);
    expect(dashboard?.external.worker).toBeUndefined();
    expect(lines.join("\n")).not.toContain("socket-detail");
  });
});

describe("request trace: configuration", () => {
  const BASE_ENV = {
    DATABASE_URL: "postgres://localhost/test",
    SUPABASE_URL: "https://example-project.supabase.co",
  };

  it("turns on only with PERF_LOGS=1 outside production", () => {
    expect(loadConfig(BASE_ENV).perfLogs).toBe(false);
    expect(loadConfig({ ...BASE_ENV, PERF_LOGS: "1" }).perfLogs).toBe(true);
    expect(loadConfig({ ...BASE_ENV, PERF_LOGS: "true" }).perfLogs).toBe(false);
    expect(loadConfig({ ...BASE_ENV, PERF_LOGS: "1", ...PRODUCTION_SETTINGS }).perfLogs).toBe(false);
  });
});

const PRODUCTION_SETTINGS = {
  NODE_ENV: "production",
  CRON_SECRET: "production-cron-secret-with-more-than-32-characters",
  WORKER_SHARED_SECRET: "production-worker-secret-with-more-than-32-characters",
  WORKER_BASE_URL: "https://worker.example.com",
  WEB_ORIGIN: "https://financial.example.com",
  R2_ACCOUNT_ID: "acc123",
  R2_BUCKET: "finance-pdfs",
  R2_ACCESS_KEY_ID: "key",
  R2_SECRET_ACCESS_KEY: "secret",
};

function tracedPerf(lines: string[]) {
  return createPerf({ enabled: true, write: (line) => lines.push(line) });
}

function parse(lines: string[]): Line {
  const last = lines.at(-1);
  if (last === undefined) throw new Error("no request line was written");
  return JSON.parse(last) as Line;
}
