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
  USER_A,
  type TestApp,
} from "@/app/tests/support/test-app.support";

const NOVEMBER = "2026-11-01";

describe("FS-04: budget carryover in MVP scope", () => {
  let testApp: TestApp;
  let accountId: string;

  beforeEach(async () => {
    testApp = await createTestApp();
    accountId = await createAccountFor(testApp, USER_A);
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("carries the unused budget of a month inside the window into the next month", async () => {
    await setFoodBudget({ limit: "500.00", carryover_window_months: 3 }, "2026-10-01");
    await spendFood("2026-10-01", "-300.00");

    const dashboard = await dashboardFor(testApp, USER_A, NOVEMBER);

    expect(categoryOf(dashboard, "food").carryover).toBe("200.00");
    expect(categoryOf(dashboard, "food").available).toBe("700.00");
  });

  it("FS-04 negative test: unused budget from before the window does not carry", async () => {
    await setFoodBudget({ limit: "500.00", carryover_window_months: 2 }, "2026-08-01");

    const dashboard = await dashboardFor(testApp, USER_A, NOVEMBER);

    expect(categoryOf(dashboard, "food").carryover).toBe("1000.00");
  });

  it("an overspent month adds nothing to the carryover, not a negative amount", async () => {
    await setFoodBudget({ limit: "500.00", carryover_window_months: 1 }, "2026-10-01");
    await spendFood("2026-10-01", "-800.00");

    const dashboard = await dashboardFor(testApp, USER_A, NOVEMBER);

    expect(categoryOf(dashboard, "food").carryover).toBe("0.00");
  });

  async function setFoodBudget(body: Record<string, unknown>, startMonth: string): Promise<void> {
    await callApi(testApp, USER_A, "PUT", "/budget/categories/food", body);
    await backdateBudgetStart(testApp, USER_A, startMonth);
  }

  async function spendFood(competenceMonth: string, amount: string): Promise<void> {
    await postCorrectionFor(testApp, USER_A, {
      amount,
      category: "food",
      account_id: accountId,
      purchase_date: `${competenceMonth.slice(0, 8)}10`,
      competence_month: competenceMonth,
    });
  }
  it("moves the leftover of a closed window to the reserve once, when the close runs after the window ends", async () => {
    await setFoodBudget({ limit: "500.00", carryover_window_months: 1 }, "2026-10-01");
    await spendFood("2026-10-01", "-200.00");

    testApp.clock.set("2026-11-30");
    await closeBudgets(testApp);
    const duringWindow = await dashboardFor(testApp, USER_A, NOVEMBER);
    testApp.clock.set("2026-12-01");
    await closeBudgets(testApp);
    const afterWindow = await dashboardFor(testApp, USER_A, NOVEMBER);
    await closeBudgets(testApp);
    const repeated = await dashboardFor(testApp, USER_A, NOVEMBER);

    expect(duringWindow.reserve_balance).toBe("0.00");
    expect(afterWindow.reserve_balance).toBe("300.00");
    expect(repeated.reserve_balance).toBe("300.00");
  });

  it("FS-04 negative test: reading the dashboard does not move the window or the reserve", async () => {
    await setFoodBudget({ limit: "500.00", carryover_window_months: 1 }, "2026-10-01");
    await spendFood("2026-10-01", "-200.00");

    testApp.clock.set("2026-12-01");
    const first = await dashboardFor(testApp, USER_A, NOVEMBER);
    const second = await dashboardFor(testApp, USER_A, NOVEMBER);
    const [movements] = await testApp.db.query(`SELECT count(*)::int AS n FROM reserve_movement`);

    expect(first.reserve_balance).toBe("0.00");
    expect(second.reserve_balance).toBe("0.00");
    expect(Number(movements?.n)).toBe(0);
  });

  it("a close with the wrong worker secret returns 401 and moves nothing", async () => {
    await setFoodBudget({ limit: "500.00", carryover_window_months: 1 }, "2026-10-01");
    await spendFood("2026-10-01", "-200.00");

    testApp.clock.set("2026-12-01");
    const response = await closeBudgets(testApp, "wrong-secret");
    const dashboard = await dashboardFor(testApp, USER_A, NOVEMBER);

    expect(response.status).toBe(401);
    expect(dashboard.reserve_balance).toBe("0.00");
  });

  it("starts a new category budget on the first day of the clock's month", async () => {
    testApp.clock.set("2026-11-20");
    await callApi(testApp, USER_A, "PUT", "/budget/categories/food", { limit: "500.00" });

    const [row] = await testApp.db.query(
      `SELECT to_char(start_month, 'YYYY-MM-DD') AS start_month FROM category_budget WHERE user_id = $1`,
      [USER_A],
    );

    expect(row?.start_month).toBe("2026-11-01");
  });

  it("keeps the reserve credit and the window movement together: a refused credit leaves no movement", async () => {
    await setFoodBudget({ limit: "500.00", carryover_window_months: 1 }, "2026-10-01");
    await spendFood("2026-10-01", "-200.00");
    await callApi(testApp, USER_A, "PUT", "/budget/period", { start_day: 1 });
    await testApp.db.exec(`CREATE FUNCTION refuse_credit() RETURNS trigger AS $$
      BEGIN RAISE EXCEPTION 'reserve credit refused'; END; $$ LANGUAGE plpgsql;
      CREATE TRIGGER refuse_credit BEFORE UPDATE ON budget FOR EACH ROW EXECUTE FUNCTION refuse_credit();`);

    testApp.clock.set("2026-12-01");
    const response = await closeBudgets(testApp);
    const [movements] = await testApp.db.query(
      `SELECT count(*)::int AS n FROM reserve_movement WHERE type = 'surplus_inflow'`,
    );

    expect(response.status).toBe(503);
    expect(Number(movements?.n)).toBe(0);
  });

  it("FS-04 negative test: the leftover of a window that ended leaves the carryover and is not lost", async () => {
    await setFoodBudget({ limit: "500.00", carryover_window_months: 1 }, "2026-10-01");
    await spendFood("2026-10-01", "-200.00");

    testApp.clock.set("2026-12-01");
    await closeBudgets(testApp);
    const december = await dashboardFor(testApp, USER_A, "2026-12-01");

    // Only November's unspent R$ 500,00 carries. October's R$ 300,00 is in the reserve.
    expect(categoryOf(december, "food").carryover).toBe("500.00");
    expect(december.reserve_balance).toBe("300.00");
  });
});
