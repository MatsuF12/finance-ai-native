import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  callApi,
  createAccountFor,
  createTestApp,
  postCorrectionFor,
  TEST_CRON_SECRET,
  USER_A,
  USER_B,
  type TestApp,
} from "@/app/tests/support/test-app.support";

interface SummaryBody {
  summary_date: string;
  competence_month: string;
  spend_left: string;
  month_total: string;
}

describe("FS-22: in-app financial summary", () => {
  let testApp: TestApp;
  let account: string;

  beforeEach(async () => {
    testApp = await createTestApp();
    account = await createAccountFor(testApp, USER_A);
    // A user row exists once the user has called the API (the cron reaches every user row).
    await callApi(testApp, USER_A, "GET", "/summaries");
    await callApi(testApp, USER_B, "GET", "/summaries");
  });

  afterEach(async () => {
    vi.unstubAllGlobals();
    await testApp.db.close();
  });

  it("the daily run stores one summary per user, with the dashboard figures of the day", async () => {
    await postDecemberTransaction("income", "1000.00");
    await postDecemberTransaction("expense", "250.00");

    const response = await generate();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ generated: 2 });
    expect(await listFor(USER_A)).toEqual([
      expect.objectContaining({
        summary_date: "2026-12-01",
        competence_month: "2026-12-01",
        spend_left: "750.00",
        month_total: "750.00",
      }),
    ]);
  });

  it("FS-22 negative test: the summary run calls no outbound service, so no e-mail is sent", async () => {
    const fetchSpy = vi.fn(async () => Response.json({}));
    vi.stubGlobal("fetch", fetchSpy);

    await generate();

    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("a second run on the same day writes no second row", async () => {
    await generate();
    await generate();

    expect(await listFor(USER_A)).toHaveLength(1);
  });

  it("a user sees only their own summaries", async () => {
    await generate();

    expect(await listFor(USER_B)).toHaveLength(1);
    const rows = await testApp.db.query(`SELECT user_id FROM financial_summary`);
    expect(rows.map((row) => row.user_id).sort()).toEqual([USER_A, USER_B].sort());
    expect(await listFor(USER_A)).toHaveLength(1);
  });

  it("refuses the run without the worker secret, and writes nothing", async () => {
    const response = await testApp.app.request("/summaries/generate", {
      method: "POST",
      headers: { "x-cron-secret": "wrong" },
    });

    expect(response.status).toBe(401);
    expect(await testApp.db.query(`SELECT id FROM financial_summary`)).toEqual([]);
  });

  function generate() {
    return testApp.app.request("/summaries/generate", {
      method: "POST",
      headers: { "x-cron-secret": TEST_CRON_SECRET },
    });
  }

  async function postDecemberTransaction(direction: "income" | "expense", amount: string): Promise<void> {
    const response = await postCorrectionFor(testApp, USER_A, {
      type: "normal",
      direction,
      amount,
      account_id: account,
      purchase_date: "2026-12-02",
      competence_month: "2026-12-01",
    });
    expect(response.status).toBe(201);
  }

  async function listFor(userId: string): Promise<SummaryBody[]> {
    return (await (await callApi(testApp, userId, "GET", "/summaries")).json()) as SummaryBody[];
  }
});
