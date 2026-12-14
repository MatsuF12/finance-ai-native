import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  backdateBudgetStart,
  categoryOf,
  callApi,
  closeBudgets,
  createAccountFor,
  createTestApp,
  dashboardFor,
  postCorrectionFor,
  setReserveBalance,
  USER_A,
  type TestApp,
} from "@/app/tests/support/test-app.support";

const NOVEMBER = "2026-11-01";

describe("FS-37: carryover window, central reserve and overrun rules", () => {
  let testApp: TestApp;
  let accountId: string;

  beforeEach(async () => {
    testApp = await createTestApp();
    accountId = await createAccountFor(testApp, USER_A);
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("funds an overrun from the reserve in automatic mode and marks it as reserve-funded", async () => {
    await setFoodBudget("automatic");
    await setReserveBalance(testApp, USER_A, "200.00");
    await spendFood("-150.00");

    const food = categoryOf(await dashboardFor(testApp, USER_A, NOVEMBER), "food");

    expect(food.overrun).toEqual({ amount: "50.00", origin: "reserve", alert: false });
  });

  it("waits for the user's confirmation when the reserve is in confirmation mode", async () => {
    await setFoodBudget("confirmation");
    await setReserveBalance(testApp, USER_A, "200.00");
    await spendFood("-150.00");

    const food = categoryOf(await dashboardFor(testApp, USER_A, NOVEMBER), "food");

    expect(food.overrun).toEqual({ amount: "50.00", origin: "reserve_awaiting_confirmation", alert: false });
  });

  it("FS-37 negative test: an overrun with an empty reserve is not silent and shows the main-balance source", async () => {
    await setFoodBudget("automatic");
    await setReserveBalance(testApp, USER_A, "0.00");
    await spendFood("-150.00");

    const food = categoryOf(await dashboardFor(testApp, USER_A, NOVEMBER), "food");

    expect(food.overrun).toEqual({ amount: "50.00", origin: "main_balance", alert: true });
    expect(food.remaining).toBe("-50.00");
  });

  it("falls back to the main balance when the reserve does not cover the whole overrun", async () => {
    await setFoodBudget("automatic");
    await setReserveBalance(testApp, USER_A, "30.00");
    await spendFood("-150.00");

    const food = categoryOf(await dashboardFor(testApp, USER_A, NOVEMBER), "food");

    expect(food.overrun.origin).toBe("main_balance");
    expect(food.overrun.alert).toBe(true);
  });

  it("drains the reserve to zero when it is smaller than the overrun, and the rest falls on the main balance", async () => {
    await setFoodBudget("automatic");
    await setReserveBalance(testApp, USER_A, "30.00");
    await spendFood("-150.00");

    await closeBudgets(testApp);
    const dashboard = await dashboardFor(testApp, USER_A, NOVEMBER);

    expect(categoryOf(dashboard, "food").overrun).toEqual({ amount: "50.00", origin: "main_balance", alert: true });
    expect(dashboard.reserve_balance).toBe("0.00");
  });

  it("debits the reserve only by the overrun when the reserve is larger", async () => {
    await setFoodBudget("automatic");
    await setReserveBalance(testApp, USER_A, "200.00");
    await spendFood("-150.00");

    await closeBudgets(testApp);
    const dashboard = await dashboardFor(testApp, USER_A, NOVEMBER);

    expect(dashboard.reserve_balance).toBe("150.00");
  });

  it("FS-37 negative test: a repeated close does not debit the reserve twice", async () => {
    await setFoodBudget("automatic");
    await setReserveBalance(testApp, USER_A, "200.00");
    await spendFood("-150.00");

    await closeBudgets(testApp);
    await closeBudgets(testApp);
    const repeated = await dashboardFor(testApp, USER_A, NOVEMBER);

    expect(repeated.reserve_balance).toBe("150.00");
    expect(categoryOf(repeated, "food").overrun.origin).toBe("reserve");
  });

  it("FS-37 negative test: reading the dashboard does not debit the reserve", async () => {
    await setFoodBudget("automatic");
    await setReserveBalance(testApp, USER_A, "200.00");
    await spendFood("-150.00");

    const first = await dashboardFor(testApp, USER_A, NOVEMBER);
    const second = await dashboardFor(testApp, USER_A, NOVEMBER);
    const [movements] = await testApp.db.query(`SELECT count(*)::int AS n FROM reserve_movement`);

    expect(first.reserve_balance).toBe("200.00");
    expect(second.reserve_balance).toBe("200.00");
    expect(categoryOf(second, "food").overrun).toEqual({ amount: "50.00", origin: "reserve", alert: false });
    expect(Number(movements?.n)).toBe(0);
  });

  it("debits only the new part when the overrun grows after an earlier close", async () => {
    await setFoodBudget("automatic");
    await setReserveBalance(testApp, USER_A, "200.00");
    await spendFood("-150.00");
    await closeBudgets(testApp);
    await spendFood("-30.00");

    await closeBudgets(testApp);
    const dashboard = await dashboardFor(testApp, USER_A, NOVEMBER);

    expect(categoryOf(dashboard, "food").overrun).toEqual({ amount: "80.00", origin: "reserve", alert: false });
    expect(dashboard.reserve_balance).toBe("120.00");
  });

  it("does not debit the reserve while the user has not confirmed the overrun", async () => {
    await setFoodBudget("confirmation");
    await setReserveBalance(testApp, USER_A, "200.00");
    await spendFood("-150.00");

    await closeBudgets(testApp);
    const dashboard = await dashboardFor(testApp, USER_A, NOVEMBER);

    expect(dashboard.reserve_balance).toBe("200.00");
  });

  async function setFoodBudget(reserveMode: "automatic" | "confirmation"): Promise<void> {
    await callApi(testApp, USER_A, "PUT", "/budget/categories/food", {
      limit: "100.00",
      carryover_window_months: 1,
      reserve_mode: reserveMode,
    });
    await backdateBudgetStart(testApp, USER_A, "2026-11-01");
  }

  async function spendFood(amount: string): Promise<void> {
    await postCorrectionFor(testApp, USER_A, {
      amount,
      category: "food",
      account_id: accountId,
      purchase_date: "2026-11-10",
      competence_month: NOVEMBER,
    });
  }
});
