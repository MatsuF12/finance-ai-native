import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  backdateBudgetStart,
  callApi,
  categoryOf,
  createAccountFor,
  createTestApp,
  dashboardFor,
  postCorrectionFor,
  type DashboardBody,
  USER_A,
  type TestApp,
} from "@/app/tests/support/test-app.support";

const DECEMBER = "2026-12-01";

// Decision 2026-12-11 00:52: yellow pace warning at 80% consumed and a projection above the limit.
describe("DEC-20261211-0052: budget pace alert", () => {
  let testApp: TestApp;
  let accountId: string;

  beforeEach(async () => {
    testApp = await createTestApp();
    accountId = await createAccountFor(testApp, USER_A);
    await callApi(testApp, USER_A, "PUT", "/budget/categories/food", { limit: "1000.00" });
    await backdateBudgetStart(testApp, USER_A, DECEMBER);
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("negative test: a category at 50% consumed with a projected overrun shows no warning", async () => {
    testApp.clock.set("2026-12-05");
    await spendFood("500.00", "2026-12-05");

    const pace = paceOfFood(await dashboardFor(testApp, USER_A, DECEMBER));

    expect(pace).toEqual({
      spent_to_date: "500.00",
      elapsed_days: 5,
      total_days: 31,
      projected: "3100.00",
      warning: false,
    });
  });

  it("warns at 85% consumed when the projection is above the limit", async () => {
    testApp.clock.set("2026-12-15");
    await spendFood("850.00", "2026-12-15");

    const pace = paceOfFood(await dashboardFor(testApp, USER_A, DECEMBER));

    expect(pace).toMatchObject({ projected: "1756.66", warning: true });
  });

  it("negative test: at 85% consumed with a projection not above the limit there is no warning", async () => {
    testApp.clock.set("2026-12-31");
    await spendFood("850.00", "2026-12-31");

    const pace = paceOfFood(await dashboardFor(testApp, USER_A, DECEMBER));

    expect(pace).toMatchObject({ projected: "850.00", warning: false });
  });

  it("counts only purchases up to today in the consumed amount", async () => {
    testApp.clock.set("2026-12-15");
    await spendFood("850.00", "2026-12-20");

    const pace = paceOfFood(await dashboardFor(testApp, USER_A, DECEMBER));

    expect(pace).toMatchObject({ spent_to_date: "0.00", warning: false });
  });

  it("counts the days from the start of a period that starts on day 5, not from day 1", async () => {
    await callApi(testApp, USER_A, "PUT", "/budget/period", { start_day: 5 });
    testApp.clock.set("2026-12-15");
    await spendFood("850.00", "2026-12-06");

    const pace = paceOfFood(await dashboardFor(testApp, USER_A, DECEMBER));

    expect(pace).toEqual({
      spent_to_date: "850.00",
      elapsed_days: 11,
      total_days: 31,
      projected: "2395.45",
      warning: true,
    });
  });

  it("negative test: with a period from day 5, a purchase of day 2 belongs to the previous period and is not counted", async () => {
    await callApi(testApp, USER_A, "PUT", "/budget/period", { start_day: 5 });
    testApp.clock.set("2026-12-15");
    await spendFood("850.00", "2026-12-02");

    const pace = paceOfFood(await dashboardFor(testApp, USER_A, DECEMBER));

    expect(pace).toMatchObject({ spent_to_date: "0.00", elapsed_days: 11, warning: false });
  });

  function paceOfFood(dashboard: DashboardBody) {
    return categoryOf(dashboard, "food").pace;
  }

  async function spendFood(amount: string, purchaseDate: string): Promise<void> {
    const response = await postCorrectionFor(testApp, USER_A, {
      type: "normal",
      direction: "expense",
      amount,
      category: "food",
      account_id: accountId,
      purchase_date: purchaseDate,
      competence_month: DECEMBER,
    });
    expect(response.status).toBe(201);
  }
});
