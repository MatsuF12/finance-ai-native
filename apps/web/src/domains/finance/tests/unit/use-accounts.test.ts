import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchAccounts } from "@/domains/finance/hooks/use-accounts";
import { createApiClient } from "@/infra/api-client";

const API_URL = "http://api.test";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("useAccounts", () => {
  it("returns unauthenticated without a session and does not call the API", async () => {
    const fakeFetch = vi.fn();
    vi.stubGlobal("fetch", fakeFetch);

    const state = await fetchAccounts("", null, createApiClient(API_URL));

    expect(state).toEqual({ status: "unauthenticated" });
    expect(fakeFetch).not.toHaveBeenCalled();
  });

  it("FS-49: sends the institution filter to the API", async () => {
    const fakeFetch = vi.fn<typeof fetch>(async () => Response.json([]));
    vi.stubGlobal("fetch", fakeFetch);

    await fetchAccounts("Itaú", "session-token", createApiClient(API_URL));

    const [url] = fakeFetch.mock.calls[0] ?? [];
    expect(String(url)).toContain("/accounts?institution=Ita");
  });

  it("lists every account when the filter is blank", async () => {
    const fakeFetch = vi.fn<typeof fetch>(async () => Response.json([]));
    vi.stubGlobal("fetch", fakeFetch);

    await fetchAccounts("   ", "session-token", createApiClient(API_URL));

    const [url] = fakeFetch.mock.calls[0] ?? [];
    expect(String(url)).toBe(`${API_URL}/accounts`);
  });

  it("reports an error when the API responds with an error", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>(async () => Response.json({ error: "boom" }, { status: 500 })),
    );

    const state = await fetchAccounts("", "session-token", createApiClient(API_URL));

    expect(state.status).toBe("error");
  });
});
