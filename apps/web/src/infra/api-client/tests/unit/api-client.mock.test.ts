import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MOCK_ACCESS_TOKEN } from "@/shared/config/mock-auth.config";

const session = vi.hoisted(() => ({
  refreshBrowserAccessToken: vi.fn<() => Promise<string | null>>(),
  endBrowserSession: vi.fn<() => Promise<void>>(),
}));

vi.mock("@/infra/supabase", () => session);

async function loadMockClient() {
  vi.resetModules();
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv("NEXT_PUBLIC_MOCK_AUTH", "1");
  const { createApiClient } = await import("@/infra/api-client");
  const { API_URL } = await import("@/shared/config/app.config");
  return createApiClient(API_URL);
}

beforeEach(() => {
  session.refreshBrowserAccessToken.mockResolvedValue("token-b");
  session.endBrowserSession.mockResolvedValue(undefined);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("createApiClient in dev:mock", () => {
  it("never calls fetch, with the simulated token", async () => {
    const fakeFetch = vi.fn<typeof fetch>(async () => Response.json([]));
    vi.stubGlobal("fetch", fakeFetch);
    const client = await loadMockClient();

    await client.accounts.$get({ query: {} }, { headers: { Authorization: `Bearer ${MOCK_ACCESS_TOKEN}` } });

    expect(fakeFetch).not.toHaveBeenCalled();
  });

  it("never calls fetch, even without any token", async () => {
    const fakeFetch = vi.fn<typeof fetch>(async () => Response.json([]));
    vi.stubGlobal("fetch", fakeFetch);
    const client = await loadMockClient();

    await client.accounts.$get({ query: {} });

    expect(fakeFetch).not.toHaveBeenCalled();
  });

  it("answers 503 explicitly, never a success", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>(async () => Response.json([])),
    );
    const client = await loadMockClient();

    const response = await client.accounts.$get({ query: {} });

    expect(response.ok).toBe(false);
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({
      error: "mock_api_unavailable",
      message: "dev:mock não chama a API.",
    });
  });

  it("never refreshes the token, ends the session or redirects, even when it would be a 401", async () => {
    const assign = vi.fn();
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>(async () => new Response(null, { status: 401 })),
    );
    vi.stubGlobal("window", { location: { pathname: "/budget", search: "", assign } });
    const client = await loadMockClient();

    await client.accounts.$get({ query: {} }, { headers: { Authorization: `Bearer ${MOCK_ACCESS_TOKEN}` } });

    expect(session.refreshBrowserAccessToken).not.toHaveBeenCalled();
    expect(session.endBrowserSession).not.toHaveBeenCalled();
    expect(assign).not.toHaveBeenCalled();
  });
});
