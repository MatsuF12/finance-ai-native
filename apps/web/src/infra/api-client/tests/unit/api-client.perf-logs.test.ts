import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from "vitest";
import { installFakeObserver, resourceEntry } from "@/infra/api-client/tests/support/fake-performance-observer.support";

const session = vi.hoisted(() => ({
  refreshBrowserAccessToken: vi.fn<() => Promise<string | null>>(),
  endBrowserSession: vi.fn<() => Promise<void>>(),
}));

vi.mock("@/infra/supabase", () => session);

const API_URL = "http://api.test";
const OPTIONS = { headers: { Authorization: "Bearer token-a" } };
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

async function loadClient() {
  vi.resetModules();
  const { createApiClient } = await import("@/infra/api-client");
  return createApiClient(API_URL);
}

let clock = 0;
let info: MockInstance<typeof console.info>;

beforeEach(() => {
  session.refreshBrowserAccessToken.mockResolvedValue(null);
  session.endBrowserSession.mockResolvedValue(undefined);
  vi.stubEnv("NEXT_PUBLIC_PERF_LOGS", "1");
  vi.stubGlobal("window", { location: { assign: vi.fn() } });
  vi.stubGlobal("PerformanceObserver", undefined);
  clock = 0;
  vi.spyOn(performance, "now").mockImplementation(() => clock);
  info = vi.spyOn(console, "info").mockImplementation(() => undefined);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function loggedEntries(): Record<string, unknown>[] {
  return info.mock.calls.map((call) => call[1] as Record<string, unknown>);
}

describe("createApiClient request trace (NEXT_PUBLIC_PERF_LOGS=1)", () => {
  it("sends a UUID v4 X-Request-ID and logs method, normalized route, status and headers time", async () => {
    const fakeFetch = vi.fn<typeof fetch>(async () => Response.json([]));
    vi.stubGlobal("fetch", fakeFetch);

    await (await loadClient()).accounts.$get({ query: {} }, OPTIONS);

    const requestId = new Headers(fakeFetch.mock.calls[0]?.[1]?.headers).get("X-Request-ID") ?? "";
    expect(requestId).toMatch(UUID_V4);
    expect(loggedEntries()).toEqual([
      { requestId, method: "GET", route: "/accounts", status: 200, headersMs: 0, attempt: 1, repeatCount: 1 },
    ]);
    expect(info).toHaveBeenCalledWith("[api-perf]", expect.any(Object));
  });

  it("gives each request its own ID", async () => {
    const fakeFetch = vi.fn<typeof fetch>(async () => Response.json([]));
    vi.stubGlobal("fetch", fakeFetch);
    const client = await loadClient();

    await client.accounts.$get({ query: {} }, OPTIONS);
    clock = 10_000;
    await client.cards.$get({ query: {} }, OPTIONS);

    const ids = fakeFetch.mock.calls.map((call) => new Headers(call[1]?.headers).get("X-Request-ID"));
    expect(ids[0]).not.toBe(ids[1]);
  });

  it("logs only the static route, never ids, query values, tokens or dates", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>(async () => Response.json({})),
    );
    const client = await loadClient();

    await client.transactions[":id"].$get(
      { param: { id: "leg-9f1c-secret" } },
      { headers: { Authorization: "Bearer token-a" } },
    );
    await client.transactions.$get({ query: { competence_month: "2026-12" } }, OPTIONS);

    const serialized = JSON.stringify(loggedEntries());
    expect(loggedEntries().map((entry) => entry.route)).toEqual(["/transactions/:param", "/transactions"]);
    expect(serialized).not.toContain("leg-9f1c-secret");
    expect(serialized).not.toContain("token-a");
    expect(serialized).not.toContain("2026-12");
  });

  it("logs failed requests with status failed and keeps the original error for the caller", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>(async () => {
        throw new Error("socket-detail-xyz");
      }),
    );

    const attempt = (await loadClient()).accounts.$get({ query: {} }, OPTIONS);

    await expect(attempt).rejects.toThrow("socket-detail-xyz");
    expect(loggedEntries()).toEqual([
      expect.objectContaining({ method: "GET", route: "/accounts", status: "failed", attempt: 1 }),
    ]);
    expect(JSON.stringify(loggedEntries())).not.toContain("socket-detail-xyz");
  });

  it("groups repeated GETs of the same resource inside the window", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>(async () => Response.json([])),
    );
    const client = await loadClient();

    await client.accounts.$get({ query: {} }, OPTIONS);
    clock = 1_000;
    await client.accounts.$get({ query: {} }, OPTIONS);

    expect(loggedEntries().map((entry) => entry.repeatCount)).toEqual([1, 2]);
  });

  it("does not confuse distinct resources or distinct queries", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>(async () => Response.json({})),
    );
    const client = await loadClient();

    await client.transactions[":id"].$get({ param: { id: "leg-a" } }, OPTIONS);
    await client.transactions[":id"].$get({ param: { id: "leg-b" } }, OPTIONS);
    await client.transactions.$get({ query: { competence_month: "2026-11" } }, OPTIONS);
    await client.transactions.$get({ query: { competence_month: "2026-12" } }, OPTIONS);

    expect(loggedEntries().map((entry) => entry.repeatCount)).toEqual([1, 1, 1, 1]);
  });

  it("stops counting a repeat once the window has passed", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>(async () => Response.json([])),
    );
    const client = await loadClient();

    await client.accounts.$get({ query: {} }, OPTIONS);
    clock = 6_000;
    await client.accounts.$get({ query: {} }, OPTIONS);

    expect(loggedEntries().map((entry) => entry.repeatCount)).toEqual([1, 1]);
  });

  it("forgets the oldest tracked key beyond the memory limit", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>(async () => Response.json({})),
    );
    const client = await loadClient();

    await client.transactions[":id"].$get({ param: { id: "leg-0" } }, OPTIONS);
    for (let index = 1; index <= 50; index += 1) {
      await client.transactions[":id"].$get({ param: { id: `leg-${index}` } }, OPTIONS);
    }
    await client.transactions[":id"].$get({ param: { id: "leg-0" } }, OPTIONS);

    expect(loggedEntries().at(-1)?.repeatCount).toBe(1);
  });

  it("traces a 401 retry as attempt 2 without counting it as a repeated read", async () => {
    session.refreshBrowserAccessToken.mockResolvedValue("token-b");
    vi.stubGlobal(
      "fetch",
      vi
        .fn<typeof fetch>()
        .mockResolvedValueOnce(new Response(null, { status: 401 }))
        .mockResolvedValueOnce(Response.json([])),
    );

    await (await loadClient()).accounts.$get({ query: {} }, OPTIONS);

    const [first, retry] = loggedEntries();
    expect(first).toEqual(expect.objectContaining({ status: 401, attempt: 1, repeatCount: 1 }));
    expect(retry).toEqual(expect.objectContaining({ status: 200, attempt: 2, repeatCount: null }));
    expect(retry?.requestId).not.toBe(first?.requestId);
  });

  it("sends nothing extra and logs nothing when the flag is off", async () => {
    vi.stubEnv("NEXT_PUBLIC_PERF_LOGS", "");
    const fakeFetch = vi.fn<typeof fetch>(async () => Response.json([]));
    vi.stubGlobal("fetch", fakeFetch);

    await (await loadClient()).accounts.$get({ query: {} }, OPTIONS);

    expect(new Headers(fakeFetch.mock.calls[0]?.[1]?.headers).has("X-Request-ID")).toBe(false);
    expect(info).not.toHaveBeenCalled();
  });

  it("stays off in production even with the flag set", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_API_URL", "https://api.example.test");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://supabase.example.test");
    const fakeFetch = vi.fn<typeof fetch>(async () => Response.json([]));
    vi.stubGlobal("fetch", fakeFetch);

    await (await loadClient()).accounts.$get({ query: {} }, OPTIONS);

    expect(new Headers(fakeFetch.mock.calls[0]?.[1]?.headers).has("X-Request-ID")).toBe(false);
    expect(info).not.toHaveBeenCalled();
  });

  it("stays off on the server, so SSR neither sends the header nor keeps state", async () => {
    vi.stubGlobal("window", undefined);
    const fakeFetch = vi.fn<typeof fetch>(async () => Response.json([]));
    vi.stubGlobal("fetch", fakeFetch);

    await (await loadClient()).accounts.$get({ query: {} }, OPTIONS);

    expect(new Headers(fakeFetch.mock.calls[0]?.[1]?.headers).has("X-Request-ID")).toBe(false);
    expect(info).not.toHaveBeenCalled();
  });
});

describe("request trace headers and logs", () => {
  it("sends the caller's headers intact, never logs their values, and returns the response unread", async () => {
    const original = Response.json({ rows: [1] });
    const fakeFetch = vi.fn<typeof fetch>(async () => original);
    vi.stubGlobal("fetch", fakeFetch);
    const client = await loadClient();

    const response = await client.accounts.$get(
      { query: {} },
      { headers: { Authorization: "Bearer SENTINEL-xyz-9", "Content-Type": "application/json-sentinel" } },
    );

    const sentHeaders = new Headers(fakeFetch.mock.calls[0]?.[1]?.headers);
    expect(sentHeaders.get("Authorization")).toBe("Bearer SENTINEL-xyz-9");
    expect(sentHeaders.get("Content-Type")).toBe("application/json-sentinel");
    expect(sentHeaders.get("X-Request-ID")).toMatch(UUID_V4);
    expect(response).toBe(original);
    expect(await response.json()).toEqual({ rows: [1] });
    expect(JSON.stringify(info.mock.calls)).not.toContain("SENTINEL");
    expect(JSON.stringify(info.mock.calls)).not.toContain("application/json-sentinel");
  });
});

function linesWith(info: MockInstance<typeof console.info>, label: string): Record<string, unknown>[] {
  return info.mock.calls.filter((call) => call[0] === label).map((call) => call[1] as Record<string, unknown>);
}

describe("request trace total timing (PerformanceResourceTiming)", () => {
  it("matches two simultaneous calls to the same URL by requestId when they finish in reverse order", async () => {
    const observer = installFakeObserver();
    const ids: string[] = [];
    const resolvers: ((response: Response) => void)[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>(
        (_input, init) =>
          new Promise<Response>((resolve) => {
            ids.push(new Headers(init?.headers).get("X-Request-ID") ?? "");
            resolvers.push(resolve);
          }),
      ),
    );
    const client = await loadClient();

    const first = client.accounts.$get({ query: {} }, OPTIONS);
    const second = client.accounts.$get({ query: {} }, OPTIONS);
    await vi.waitFor(() => expect(ids).toHaveLength(2));
    const [firstId = "", secondId = ""] = ids;

    resolvers[1]?.(Response.json([]));
    await second;
    observer.instances[0]?.emit([resourceEntry(secondId, { startTime: 1_000, responseEnd: 1_040 })]);
    resolvers[0]?.(Response.json([]));
    await first;
    observer.instances[0]?.emit([resourceEntry(firstId, { startTime: 1_000, responseEnd: 1_090 })]);

    const totals = linesWith(info, "[api-perf:total]");
    expect(totals).toEqual([
      { requestId: secondId, method: "GET", route: "/accounts", totalMs: 40 },
      { requestId: firstId, method: "GET", route: "/accounts", totalMs: 90 },
    ]);
    expect(linesWith(info, "[api-perf]").map((line) => line.requestId)).toEqual([secondId, firstId]);
    expect(observer.instances).toHaveLength(1);
  });

  it("reports no total and no error when the browser has no resource timing", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>(async () => Response.json([])),
    );

    const response = await (await loadClient()).accounts.$get({ query: {} }, OPTIONS);

    expect(response.status).toBe(200);
    expect(linesWith(info, "[api-perf:total]")).toEqual([]);
    expect(linesWith(info, "[api-perf]")).toHaveLength(1);
  });

  it("reports no total when resource timing exists but lacks the resource type", async () => {
    installFakeObserver([]);
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>(async () => Response.json([])),
    );

    await (await loadClient()).accounts.$get({ query: {} }, OPTIONS);

    expect(linesWith(info, "[api-perf:total]")).toEqual([]);
  });

  it("reports no total for an entry without the requestId echo or without responseEnd", async () => {
    const observer = installFakeObserver();
    const ids: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>(async (_input, init) => {
        ids.push(new Headers(init?.headers).get("X-Request-ID") ?? "");
        return Response.json([]);
      }),
    );
    const client = await loadClient();
    await client.accounts.$get({ query: {} }, OPTIONS);
    const [id = ""] = ids;

    observer.instances[0]?.emit([
      { ...resourceEntry("other-id", { startTime: 0, responseEnd: 10 }) },
      { ...resourceEntry(id, { startTime: 0, responseEnd: 0 }) },
      { ...resourceEntry(id, { startTime: 0, responseEnd: 10 }), initiatorType: "img" },
      { ...resourceEntry(id, { startTime: 0, responseEnd: 10 }), serverTiming: [] },
    ]);

    expect(linesWith(info, "[api-perf:total]")).toEqual([]);
  });

  it("keeps the total off the log when the fetch fails and the pending call is cancelled", async () => {
    const observer = installFakeObserver();
    const ids: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>(async (_input, init) => {
        ids.push(new Headers(init?.headers).get("X-Request-ID") ?? "");
        throw new TypeError("network-detail-sentinel");
      }),
    );
    const client = await loadClient();
    await expect(client.accounts.$get({ query: {} }, OPTIONS)).rejects.toThrow("network-detail-sentinel");
    const [id = ""] = ids;

    observer.instances[0]?.emit([resourceEntry(id, { startTime: 0, responseEnd: 10 })]);

    expect(linesWith(info, "[api-perf:total]")).toEqual([]);
    expect(JSON.stringify(info.mock.calls)).not.toContain("network-detail-sentinel");
  });

  it("logs no URL, query or entry name, even when the resource entry carries them", async () => {
    const observer = installFakeObserver();
    const ids: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>(async (_input, init) => {
        ids.push(new Headers(init?.headers).get("X-Request-ID") ?? "");
        return Response.json([]);
      }),
    );
    const client = await loadClient();
    await client.transactions.$get({ query: { competence_month: "2026-12" } }, OPTIONS);
    const [id = ""] = ids;

    observer.instances[0]?.emit([
      resourceEntry(id, { startTime: 0, responseEnd: 25 }, "http://api.test/transactions?sentinel-query-q7"),
    ]);

    const logged = JSON.stringify(info.mock.calls);
    expect(linesWith(info, "[api-perf:total]")).toEqual([
      { requestId: id, method: "GET", route: "/transactions", totalMs: 25 },
    ]);
    expect(logged).not.toContain("sentinel-query-q7");
    expect(logged).not.toContain("2026-12");
    expect(logged).not.toContain("api.test");
  });
});
