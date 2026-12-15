import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchCards } from "@/domains/finance/hooks/use-cards";
import { createApiClient } from "@/infra/api-client";

const API_URL = "http://api.test";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("useCards", () => {
  it("returns unauthenticated without a session and does not call the API", async () => {
    const fakeFetch = vi.fn();
    vi.stubGlobal("fetch", fakeFetch);

    const state = await fetchCards(null, createApiClient(API_URL));

    expect(state).toEqual({ status: "unauthenticated" });
    expect(fakeFetch).not.toHaveBeenCalled();
  });

  it("lists the cards from GET /cards with the session token", async () => {
    const card = { id: "card-1", name: "Nubank" };
    const fakeFetch = vi.fn<typeof fetch>(async () => Response.json([card]));
    vi.stubGlobal("fetch", fakeFetch);

    const state = await fetchCards("session-token", createApiClient(API_URL));

    expect(state).toEqual({ status: "ready", data: [card] });
    const [url, init] = fakeFetch.mock.calls[0] ?? [];
    expect(String(url)).toBe(`${API_URL}/cards`);
    expect(new Headers(init?.headers).get("Authorization")).toBe("Bearer session-token");
  });

  it("reports an error when the API responds with an error", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>(async () => Response.json({ error: "boom" }, { status: 500 })),
    );

    const state = await fetchCards("session-token", createApiClient(API_URL));

    expect(state.status).toBe("error");
  });
});
