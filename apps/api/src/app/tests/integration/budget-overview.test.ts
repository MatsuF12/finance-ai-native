import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  backdateBudgetStart,
  callApi,
  closeBudgets,
  createAccountFor,
  createTestApp,
  dashboardFor,
  USER_A,
  USER_B,
  type DashboardBody,
  type TestApp,
} from "@/app/tests/support/test-app.support";

const COMP = "2026-12-01";

interface OverviewBody {
  budget: { period: { start_day: number; reserve_balance: string }; categories: unknown[] };
  categories: DashboardBody["categories"];
  reserve: { reserve_balance: string; movements: unknown[] };
}

async function setUpBudget(testApp: TestApp, startDay: number): Promise<string> {
  const accountId = await createAccountFor(testApp, USER_A);
  await callApi(testApp, USER_A, "PUT", "/budget/period", { start_day: startDay });
  const limits = [
    ["food", "800.00", 3, "automatic"],
    ["transport", "300.00", 2, "confirmation"],
    ["housing", "500.00", 3, "automatic"],
  ] as const;
  for (const [category, limit, window, mode] of limits) {
    await callApi(testApp, USER_A, "PUT", `/budget/categories/${category}`, {
      limit,
      carryover_window_months: window,
      reserve_mode: mode,
    });
  }
  await backdateBudgetStart(testApp, USER_A, "2026-09-01");
  return accountId;
}

async function spend(testApp: TestApp, accountId: string, category: string, amount: string, day: string) {
  const competence = day.slice(0, 8) + "01";
  const response = await callApi(testApp, USER_A, "POST", "/transactions", {
    type: "normal",
    direction: "expense",
    description: "Compra",
    amount,
    purchase_date: day,
    competence_month: competence,
    account_id: accountId,
    card_id: null,
    statement_period: null,
    category,
    merchant: "Loja",
    tags: [],
    installment_id: null,
  });
  expect(response.status).toBe(201);
}

async function seedHistory(testApp: TestApp, accountId: string) {
  await spend(testApp, accountId, "food", "900.00", "2026-09-10");
  await spend(testApp, accountId, "food", "200.00", "2026-10-05");
  await spend(testApp, accountId, "food", "850.00", "2026-11-12");
  await spend(testApp, accountId, "food", "120.00", "2026-12-03");
  await spend(testApp, accountId, "transport", "50.00", "2026-10-08");
  await spend(testApp, accountId, "transport", "400.00", "2026-12-04");
  await spend(testApp, accountId, "housing", "100.00", "2026-12-06");
  await closeBudgets(testApp);
}

async function overviewFor(testApp: TestApp, userId: string, competenceMonth: string) {
  const response = await callApi(testApp, userId, "GET", `/budget/overview?competence_month=${competenceMonth}`);
  return { status: response.status, body: (await response.json()) as OverviewBody };
}

async function jsonOf(testApp: TestApp, path: string): Promise<unknown> {
  return (await callApi(testApp, USER_A, "GET", path)).json();
}

describe("budget overview: same figures as the three reads it replaces", () => {
  let testApp: TestApp;

  beforeEach(async () => {
    testApp = await createTestApp({ today: "2026-12-20" });
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("returns the GET /budget body, the dashboard positions and the reserve history", async () => {
    const accountId = await setUpBudget(testApp, 1);
    await seedHistory(testApp, accountId);

    const overview = await overviewFor(testApp, USER_A, COMP);
    const budget = await jsonOf(testApp, "/budget");
    const reserve = await jsonOf(testApp, "/budget/reserve/movements");
    const dashboard = await dashboardFor(testApp, USER_A, COMP);

    expect(overview.status).toBe(200);
    expect(Object.keys(overview.body).sort()).toEqual(["budget", "categories", "category_names", "reserve"]);
    expect(overview.body.budget).toEqual(budget);
    expect(overview.body.categories).toEqual(dashboard.categories);
    expect(overview.body.reserve).toEqual(reserve);
    expect(overview.body.reserve.movements.length).toBeGreaterThan(0);
  });

  it("keeps the custom budget period (FS-36) in the same figures", async () => {
    const accountId = await setUpBudget(testApp, 5);
    await seedHistory(testApp, accountId);

    const overview = await overviewFor(testApp, USER_A, COMP);
    const dashboard = await dashboardFor(testApp, USER_A, COMP);

    expect(overview.body.budget.period.start_day).toBe(5);
    expect(overview.body.categories).toEqual(dashboard.categories);
    expect(overview.body.reserve).toEqual(await jsonOf(testApp, "/budget/reserve/movements"));
  });

  it("matches the dashboard for a past competence month", async () => {
    const accountId = await setUpBudget(testApp, 1);
    await seedHistory(testApp, accountId);

    const overview = await overviewFor(testApp, USER_A, "2026-11-01");
    const dashboard = await dashboardFor(testApp, USER_A, "2026-11-01");

    expect(overview.body.categories).toEqual(dashboard.categories);
  });

  it("uses the dashboard's competence month validation", async () => {
    expect((await overviewFor(testApp, USER_A, "2026-12")).status).toBe(400);
    expect((await overviewFor(testApp, USER_A, "2026-12-15")).status).toBe(400);
  });

  it("requires a session", async () => {
    const response = await testApp.app.request(`/budget/overview?competence_month=${COMP}`);
    expect(response.status).toBe(401);
  });

  it("answers only the caller's own data", async () => {
    const accountId = await setUpBudget(testApp, 1);
    await seedHistory(testApp, accountId);

    const other = await overviewFor(testApp, USER_B, COMP);

    expect(other.status).toBe(200);
    expect(other.body.budget.categories).toEqual([]);
    expect(other.body.categories).toEqual([]);
    expect(other.body.reserve.movements).toEqual([]);
  });

  it("reads fewer statements than the three reads it replaces, with no installment or account query", async () => {
    const accountId = await setUpBudget(testApp, 1);
    await seedHistory(testApp, accountId);

    const statements: string[] = [];
    const query = testApp.db.query.bind(testApp.db);
    testApp.db.query = (sql: string, params?: unknown[]) => {
      statements.push(sql);
      return query(sql, params);
    };
    const countOf = async (path: string) => {
      statements.length = 0;
      await callApi(testApp, USER_A, "GET", path);
      return [...statements];
    };

    const legacy =
      (await countOf("/budget")).length +
      (await countOf(`/dashboard?competence_month=${COMP}`)).length +
      (await countOf("/budget/reserve/movements")).length;
    const overview = await countOf(`/budget/overview?competence_month=${COMP}`);

    expect(overview.length).toBeLessThan(legacy);
    expect(overview.some((sql) => /installment|FROM\s+account|FROM\s+card/i.test(sql))).toBe(false);
  });
});
