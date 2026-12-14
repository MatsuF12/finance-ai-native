import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  callApi,
  createTestApp,
  dashboardFor,
  USER_A,
  USER_B,
  type TestApp,
} from "@/app/tests/support/test-app.support";

interface BudgetBody {
  period: { start_day: number; end_day: number; reserve_balance: string };
  categories: { category: string; limit: string; carryover_window_months: number; reserve_mode: string }[];
}

describe("FS-18: manual budget per category", () => {
  let testApp: TestApp;

  beforeEach(async () => {
    testApp = await createTestApp();
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("saves the amount the user sets for a category", async () => {
    const put = await callApi(testApp, USER_A, "PUT", "/budget/categories/food", { limit: "500.00" });
    const budget = (await (await callApi(testApp, USER_A, "GET", "/budget")).json()) as BudgetBody;

    expect(put.status).toBe(200);
    expect(budget.categories).toEqual([
      expect.objectContaining({
        category: "food",
        limit: "500.00",
        carryover_window_months: 3,
        reserve_mode: "confirmation",
      }),
    ]);
  });

  it("FS-18 negative test: no budget amount appears for any category without user input", async () => {
    const budget = (await (await callApi(testApp, USER_A, "GET", "/budget")).json()) as BudgetBody;
    const dashboard = await dashboardFor(testApp, USER_A, "2026-11-01");

    expect(budget.categories).toEqual([]);
    expect(dashboard.categories).toEqual([]);
  });

  it("keeps one user's category amount away from another user", async () => {
    await callApi(testApp, USER_A, "PUT", "/budget/categories/food", { limit: "500.00" });

    const budgetOfB = (await (await callApi(testApp, USER_B, "GET", "/budget")).json()) as BudgetBody;

    expect(budgetOfB.categories).toEqual([]);
  });

  it("rejects a category outside the fixed list and writes nothing", async () => {
    const response = await callApi(testApp, USER_A, "PUT", "/budget/categories/lazer", { limit: "100.00" });
    const budget = (await (await callApi(testApp, USER_A, "GET", "/budget")).json()) as BudgetBody;

    expect(response.status).toBe(400);
    expect(budget.categories).toEqual([]);
  });

  it("rejects a negative limit", async () => {
    const response = await callApi(testApp, USER_A, "PUT", "/budget/categories/food", { limit: "-1.00" });

    expect(response.status).toBe(400);
  });
});
