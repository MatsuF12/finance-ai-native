import { afterEach, describe, expect, it, vi } from "vitest";
import worker from "@/app";
import { closeBudgets } from "@/app/scheduled/close-budgets.job";
import { createEnv } from "@/app/tests/support/fakes.support";

const API_URL = "https://api.test";
const SECRET = "test-cron-secret";

afterEach(() => {
  vi.unstubAllGlobals();
});

function cronEnv() {
  return createEnv({ API_BASE_URL: API_URL, CRON_SECRET: SECRET });
}

describe("budget close cron", () => {
  it("the scheduled handler calls POST /budget/close with the cron secret", async () => {
    const calls: { url: string; init?: RequestInit }[] = [];
    vi.stubGlobal("fetch", async (input: string | URL | Request, init?: RequestInit) => {
      calls.push({ url: String(input), init });
      return Response.json({ processed: 2, failed: 0 });
    });

    await worker.scheduled({} as ScheduledController, cronEnv());

    const close = calls.find((call) => call.url === `${API_URL}/budget/close`);
    expect(close?.init?.method).toBe("POST");
    expect(new Headers(close?.init?.headers).get("x-cron-secret")).toBe(SECRET);
  });

  it("a partial close fails the run and names the counts only, so the log shows no user or amount", async () => {
    const partialFetch = async () => Response.json({ processed: 1, failed: 1 }, { status: 500 });

    const run = closeBudgets(cronEnv(), partialFetch);

    await expect(run).rejects.toThrow("budget close failed with status 500 (processed 1, failed 1)");
  });

  it("returns the API counts when the close succeeds", async () => {
    const okFetch = async () => Response.json({ processed: 3, failed: 0 });

    await expect(closeBudgets(cronEnv(), okFetch)).resolves.toEqual({ processed: 3, failed: 0 });
  });

  it("fails the run when the API refuses the close", async () => {
    const refusingFetch = async () => Response.json({ error: "close-failed" }, { status: 503 });

    await expect(closeBudgets(cronEnv(), refusingFetch)).rejects.toThrow("status 503");
  });

  it("fails before calling the API when the close is not configured", async () => {
    const calls: string[] = [];
    const fakeFetch = async (input: string | URL | Request) => {
      calls.push(String(input));
      return Response.json({ processed: 0, failed: 0 });
    };

    await expect(closeBudgets(createEnv({ API_BASE_URL: API_URL }), fakeFetch)).rejects.toThrow("not configured");
    expect(calls).toHaveLength(0);
  });
});
