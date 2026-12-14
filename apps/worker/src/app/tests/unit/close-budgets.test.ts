import { afterEach, describe, expect, it, vi } from "vitest";
import worker from "@/app";
import { closeBudgets } from "@/app/scheduled/close-budgets.job";
import { createEnv } from "@/app/tests/support/fakes.support";

const API_URL = "https://api.test";
const SECRET = "test-worker-secret";

afterEach(() => {
  vi.unstubAllGlobals();
});

function cronEnv() {
  return createEnv({ API_BASE_URL: API_URL, WORKER_SHARED_SECRET: SECRET });
}

describe("budget close cron", () => {
  it("the scheduled handler calls POST /budget/close with the shared secret", async () => {
    const calls: { url: string; init?: RequestInit }[] = [];
    vi.stubGlobal("fetch", async (input: string | URL | Request, init?: RequestInit) => {
      calls.push({ url: String(input), init });
      return Response.json({ closed: 2 });
    });

    await worker.scheduled({} as ScheduledController, cronEnv());

    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`${API_URL}/budget/close`);
    expect(calls[0]?.init?.method).toBe("POST");
    expect(new Headers(calls[0]?.init?.headers).get("x-worker-secret")).toBe(SECRET);
  });

  it("fails the run when the API refuses the close", async () => {
    const refusingFetch = async () => Response.json({ error: "close-failed" }, { status: 503 });

    await expect(closeBudgets(cronEnv(), refusingFetch)).rejects.toThrow("status 503");
  });

  it("fails before calling the API when the close is not configured", async () => {
    const calls: string[] = [];
    const fakeFetch = async (input: string | URL | Request) => {
      calls.push(String(input));
      return Response.json({ closed: 0 });
    };

    await expect(closeBudgets(createEnv({ API_BASE_URL: API_URL }), fakeFetch)).rejects.toThrow("not configured");
    expect(calls).toHaveLength(0);
  });
});
