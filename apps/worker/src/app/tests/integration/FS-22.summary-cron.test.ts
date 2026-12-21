import { afterEach, describe, expect, it, vi } from "vitest";
import worker from "@/app";
import { generateSummaries } from "@/app/scheduled/summary.job";
import { createEnv } from "@/app/tests/support/fakes.support";

const API_URL = "https://api.test";
const SECRET = "test-cron-secret";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function cronEnv() {
  return createEnv({ API_BASE_URL: API_URL, CRON_SECRET: SECRET });
}

describe("FS-22: in-app summary cron", () => {
  it("the daily cron calls POST /summaries/generate with the cron secret, after the budget close", async () => {
    const calls: { url: string; init?: RequestInit }[] = [];
    vi.stubGlobal("fetch", async (input: string | URL | Request, init?: RequestInit) => {
      calls.push({ url: String(input), init });
      return Response.json({ processed: 1, failed: 0 });
    });

    await worker.scheduled({} as ScheduledController, cronEnv());

    expect(calls.map((call) => call.url)).toEqual([`${API_URL}/budget/close`, `${API_URL}/summaries/generate`]);
    const summary = calls[1];
    expect(summary?.init?.method).toBe("POST");
    expect(new Headers(summary?.init?.headers).get("x-cron-secret")).toBe(SECRET);
  });

  it("a failed budget close does not stop the summary run, and the failure is logged", async () => {
    const calls: string[] = [];
    vi.stubGlobal("fetch", async (input: string | URL | Request) => {
      calls.push(String(input));
      return calls.length === 1 ? Response.json({ error: "close-failed" }, { status: 503 }) : Response.json({});
    });
    const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);

    await expect(worker.scheduled({} as ScheduledController, cronEnv())).resolves.toBeUndefined();

    expect(calls).toEqual([`${API_URL}/budget/close`, `${API_URL}/summaries/generate`]);
    expect(logged).toHaveBeenCalledWith(
      JSON.stringify({ message: "cron job failed", job: "budget close", error: "budget close failed with status 503" }),
    );
  });

  it("FS-22 negative test: the summary run sends no e-mail, only the one API call", async () => {
    const calls: string[] = [];
    const fakeFetch = async (input: string | URL | Request) => {
      calls.push(String(input));
      return Response.json({ processed: 2, failed: 0 });
    };

    await generateSummaries(cronEnv(), fakeFetch);

    expect(calls).toEqual([`${API_URL}/summaries/generate`]);
    expect(calls.some((url) => /mail|resend|smtp/i.test(url))).toBe(false);
  });

  it("a partial summary run fails the job with the counts, and the budget close still runs first", async () => {
    const calls: string[] = [];
    vi.stubGlobal("fetch", async (input: string | URL | Request) => {
      calls.push(String(input));
      return calls.length === 1
        ? Response.json({ processed: 0, failed: 0 })
        : Response.json({ processed: 4, failed: 1 }, { status: 500 });
    });
    const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);

    await worker.scheduled({} as ScheduledController, cronEnv());

    expect(calls).toEqual([`${API_URL}/budget/close`, `${API_URL}/summaries/generate`]);
    expect(logged).toHaveBeenCalledWith(
      JSON.stringify({
        message: "cron job failed",
        job: "summary generation",
        error: "summary generation failed with status 500 (processed 4, failed 1)",
      }),
    );
  });

  it("fails the run when the API refuses the summary", async () => {
    const refusingFetch = async () => Response.json({ error: "summary-failed" }, { status: 503 });

    await expect(generateSummaries(cronEnv(), refusingFetch)).rejects.toThrow(
      "summary generation failed with status 503",
    );
  });

  it("fails before calling the API when the summary is not configured", async () => {
    const calls: string[] = [];
    const fakeFetch = async (input: string | URL | Request) => {
      calls.push(String(input));
      return Response.json({ processed: 0, failed: 0 });
    };

    await expect(generateSummaries(createEnv({ API_BASE_URL: API_URL }), fakeFetch)).rejects.toThrow("not configured");
    expect(calls).toHaveLength(0);
  });
});
