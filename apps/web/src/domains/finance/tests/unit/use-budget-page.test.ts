import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchBudgetOverview } from "@/domains/finance/hooks/use-budget-page";
import { createApiClient } from "@/infra/api-client";

const API_URL = "http://api.test";
const MONTH = "2026-12-01";
const BODY = { budget: { categories: [] }, categories: [], reserve: { reserve_balance: "0.00", movements: [] } };

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("fetchBudgetOverview", () => {
  it("makes one GET to the overview with the competence month, and no other budget read", async () => {
    const fakeFetch = vi.fn<typeof fetch>(async () => Response.json(BODY));
    vi.stubGlobal("fetch", fakeFetch);

    const state = await fetchBudgetOverview(MONTH, "session-token", createApiClient(API_URL));

    expect(fakeFetch).toHaveBeenCalledTimes(1);
    const [url] = fakeFetch.mock.calls[0] ?? [];
    expect(String(url)).toBe(`${API_URL}/budget/overview?competence_month=${MONTH}`);
    expect(state).toEqual({ status: "ready", data: BODY });
  });

  it("returns unauthenticated without a session and does not call the API", async () => {
    const fakeFetch = vi.fn<typeof fetch>(async () => Response.json(BODY));
    vi.stubGlobal("fetch", fakeFetch);

    const state = await fetchBudgetOverview(MONTH, null, createApiClient(API_URL));

    expect(state).toEqual({ status: "unauthenticated" });
    expect(fakeFetch).not.toHaveBeenCalled();
  });

  it("reports an error when the API responds with an error, and carries no data", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>(async () => Response.json({ error: "boom" }, { status: 500 })),
    );

    const state = await fetchBudgetOverview(MONTH, "session-token", createApiClient(API_URL));

    expect(state).toEqual({ status: "error", message: "Não foi possível carregar o orçamento." });
  });

  it("reports an error when the network fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>(async () => {
        throw new TypeError("network down");
      }),
    );

    const state = await fetchBudgetOverview(MONTH, "session-token", createApiClient(API_URL));

    expect(state).toEqual({ status: "error", message: "Não foi possível carregar o orçamento." });
  });

  it("does not settle while the API answer is late", async () => {
    let respond!: (response: Response) => void;
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>(
        () =>
          new Promise<Response>((next) => {
            respond = next;
          }),
      ),
    );

    let settled = false;
    const pending = fetchBudgetOverview(MONTH, "session-token", createApiClient(API_URL)).then((state) => {
      settled = true;
      return state;
    });

    await flush();
    expect(settled).toBe(false);

    respond(Response.json(BODY));
    expect(await pending).toEqual({ status: "ready", data: BODY });
  });
});

function flush(): Promise<void> {
  return new Promise((done) => setTimeout(done, 0));
}
