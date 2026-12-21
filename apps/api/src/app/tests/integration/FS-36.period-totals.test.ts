import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  callApi,
  createAccountFor,
  createTestApp,
  dashboardFor,
  postCorrectionFor,
  USER_A,
  type DashboardBody,
  type TestApp,
} from "@/app/tests/support/test-app.support";

describe("FS-36: month totals follow the custom budget period", () => {
  let testApp: TestApp;
  let accountId: string;

  beforeEach(async () => {
    testApp = await createTestApp({ today: "2026-12-05" });
    accountId = await createAccountFor(testApp, USER_A);
    await postCorrectionFor(testApp, USER_A, {
      amount: "-80.00",
      account_id: accountId,
      purchase_date: "2026-12-04",
      competence_month: "2026-12-01",
    });
    await postCorrectionFor(testApp, USER_A, {
      amount: "-30.00",
      account_id: accountId,
      purchase_date: "2026-12-05",
      competence_month: "2026-12-01",
    });
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("counts both December purchases on the default calendar period", async () => {
    const dashboard = await dashboardFor(testApp, USER_A, "2026-12-01");

    expect(dashboard.month_total).toBe("-110.00");
    expect(dashboard.spend_left).toBe("-110.00");
  });

  it("a period from day 5 leaves the day-4 purchase out of the month total and of spend left", async () => {
    await callApi(testApp, USER_A, "PUT", "/budget/period", { start_day: 5 });

    const dashboard = await dashboardFor(testApp, USER_A, "2026-12-01");

    expect(dashboard.month_total).toBe("-30.00");
    expect(dashboard.spend_left).toBe("-30.00");
    expect(dashboard.transactions.map((transaction) => transaction.amount)).toEqual(["-30.00"]);
  });

  it("FS-36 negative test: the month total does not still count the purchase of the previous period", async () => {
    await callApi(testApp, USER_A, "PUT", "/budget/period", { start_day: 5 });

    const dashboard: DashboardBody = await dashboardFor(testApp, USER_A, "2026-12-01");

    expect(dashboard.month_total).not.toBe("-110.00");
  });
});
