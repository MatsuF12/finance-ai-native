import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createApiClient } from "@/infra/api-client";
import { SESSION_EXPIRED_PATH } from "@/shared/config/app.config";
import { MOCK_ACCESS_TOKEN } from "@/shared/config/mock-auth.config";

const session = vi.hoisted(() => ({
  refreshBrowserAccessToken: vi.fn<() => Promise<string | null>>(),
  endBrowserSession: vi.fn<() => Promise<void>>(),
}));

vi.mock("@/infra/supabase", () => session);

const API_URL = "http://api.test";
const OPTIONS = { headers: { Authorization: "Bearer token-a" } };

beforeEach(() => {
  session.refreshBrowserAccessToken.mockResolvedValue(null);
  session.endBrowserSession.mockResolvedValue(undefined);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("createApiClient", () => {
  it("sends the access token as a Bearer header on each call", async () => {
    const fakeFetch = vi.fn<typeof fetch>(async () => Response.json([]));
    vi.stubGlobal("fetch", fakeFetch);

    await createApiClient(API_URL).accounts.$get({ query: {} }, OPTIONS);

    const [url, init] = fakeFetch.mock.calls[0] ?? [];
    expect(String(url)).toBe(`${API_URL}/accounts`);
    expect(new Headers(init?.headers).get("Authorization")).toBe("Bearer token-a");
  });

  it("sends the user to the login screen with the session-expired reason when the API answers 401", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>(async () => new Response(null, { status: 401 })),
    );
    const assign = vi.fn();
    vi.stubGlobal("window", { location: { assign } });

    const response = await createApiClient(API_URL).accounts.$get({ query: {} }, OPTIONS);

    expect(response.status).toBe(401);
    expect(assign).toHaveBeenCalledOnce();
    expect(assign).toHaveBeenCalledWith(SESSION_EXPIRED_PATH);
    expect(session.endBrowserSession).toHaveBeenCalledOnce();
  });

  it("returns the user to the page they were on after the session ends", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>(async () => new Response(null, { status: 401 })),
    );
    const assign = vi.fn();
    vi.stubGlobal("window", { location: { pathname: "/budget", search: "?mes=2026-12", assign } });

    await createApiClient(API_URL).accounts.$get({ query: {} }, OPTIONS);

    expect(assign).toHaveBeenCalledWith(`${SESSION_EXPIRED_PATH}&next=%2Fbudget%3Fmes%3D2026-12`);
  });

  it("does not return to an auth page", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>(async () => new Response(null, { status: 401 })),
    );
    const assign = vi.fn();
    vi.stubGlobal("window", { location: { pathname: "/login", search: "", assign } });

    await createApiClient(API_URL).accounts.$get({ query: {} }, OPTIONS);

    expect(assign).toHaveBeenCalledWith(SESSION_EXPIRED_PATH);
  });

  it("retries a 401 once with a refreshed token and keeps the page when the retry works", async () => {
    session.refreshBrowserAccessToken.mockResolvedValue("token-b");
    const fakeFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(Response.json([]));
    vi.stubGlobal("fetch", fakeFetch);
    const assign = vi.fn();
    vi.stubGlobal("window", { location: { assign } });

    const response = await createApiClient(API_URL).accounts.$get({ query: {} }, OPTIONS);

    expect(response.status).toBe(200);
    expect(fakeFetch).toHaveBeenCalledTimes(2);
    expect(new Headers(fakeFetch.mock.calls[1]?.[1]?.headers).get("Authorization")).toBe("Bearer token-b");
    expect(assign).not.toHaveBeenCalled();
    expect(session.endBrowserSession).not.toHaveBeenCalled();
  });

  it("ends the session once, without a second retry, when the refreshed token is also refused", async () => {
    session.refreshBrowserAccessToken.mockResolvedValue("token-b");
    const fakeFetch = vi.fn<typeof fetch>(async () => new Response(null, { status: 401 }));
    vi.stubGlobal("fetch", fakeFetch);
    const assign = vi.fn();
    vi.stubGlobal("window", { location: { assign } });

    await createApiClient(API_URL).accounts.$get({ query: {} }, OPTIONS);

    expect(fakeFetch).toHaveBeenCalledTimes(2);
    expect(session.endBrowserSession).toHaveBeenCalledOnce();
    expect(assign).toHaveBeenCalledOnce();
  });

  it("does not retry when the refresh returns the same token that was refused", async () => {
    session.refreshBrowserAccessToken.mockResolvedValue("token-a");
    const fakeFetch = vi.fn<typeof fetch>(async () => new Response(null, { status: 401 }));
    vi.stubGlobal("fetch", fakeFetch);
    vi.stubGlobal("window", { location: { assign: vi.fn() } });

    await createApiClient(API_URL).accounts.$get({ query: {} }, OPTIONS);

    expect(fakeFetch).toHaveBeenCalledTimes(1);
    expect(session.endBrowserSession).toHaveBeenCalledOnce();
  });

  it("never sends the simulated mock token to the API", async () => {
    const fakeFetch = vi.fn<typeof fetch>(async () => Response.json([]));
    vi.stubGlobal("fetch", fakeFetch);

    await createApiClient(API_URL).accounts.$get(
      { query: {} },
      { headers: { Authorization: `Bearer ${MOCK_ACCESS_TOKEN}` } },
    );

    const [, init] = fakeFetch.mock.calls[0] ?? [];
    expect(new Headers(init?.headers).get("Authorization")).toBeNull();
  });

  it("leaves the page alone for other failures", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>(async () => new Response(null, { status: 500 })),
    );
    const assign = vi.fn();
    vi.stubGlobal("window", { location: { assign } });

    await createApiClient(API_URL).accounts.$get({ query: {} }, OPTIONS);

    expect(assign).not.toHaveBeenCalled();
    expect(session.refreshBrowserAccessToken).not.toHaveBeenCalled();
  });
});
