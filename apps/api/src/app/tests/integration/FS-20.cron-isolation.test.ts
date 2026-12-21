import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "@/app";
import {
  backdateBudgetStart,
  callApi,
  closeBudgets,
  createAccountFor,
  createTestApp,
  postCorrectionFor,
  TEST_CRON_SECRET,
  USER_A,
  USER_B,
  type TestApp,
} from "@/app/tests/support/test-app.support";
import {
  createBudgetCloseService,
  createSummaryRepository,
  createSummaryService,
  listBudgetOwnerIds,
  listSummaryOwnerIds,
  type BudgetService,
  type DashboardService,
} from "@/domains/finance";

const DECEMBER = "2026-12-01";
const SECRET_AMOUNT = "1234.56";

describe("FS-20: cron runs isolate each user's failure (ADR-046)", () => {
  let testApp: TestApp;

  beforeEach(async () => {
    testApp = await createTestApp({ today: DECEMBER });
    for (const userId of [USER_A, USER_B]) {
      await callApi(testApp, userId, "GET", "/summaries");
      await setFoodWindowWithLeftover(userId);
    }
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await testApp.db.close();
  });

  it("FS-20 negative test: a failing user does not stop the next user, and a retry adds nothing twice", async () => {
    const report = await closeWithFailingBudgetsFor(USER_A);

    expect(report).toEqual({ processed: 1, failed: 1 });
    expect(await reserveOf(USER_A)).toBe("0.00");
    expect(await reserveOf(USER_B)).toBe("300.00");

    const retry = await closeWithRealBudgets();
    const again = await closeWithRealBudgets();

    expect(retry).toEqual({ processed: 2, failed: 0 });
    expect(again).toEqual({ processed: 2, failed: 0 });
    expect(await reserveOf(USER_A)).toBe("300.00");
    expect(await reserveOf(USER_B)).toBe("300.00");
  });

  it("a failing summary user gets no row, the next user gets one, and a retry writes no duplicate", async () => {
    const first = await generateWithFailingDashboardFor(USER_A);

    expect(first).toEqual({ processed: 1, failed: 1 });
    expect(await summaryRowsOf(USER_A)).toBe(0);
    expect(await summaryRowsOf(USER_B)).toBe(1);

    const retry = await generateWithRealDashboard();
    await generateWithRealDashboard();

    expect(retry).toEqual({ processed: 2, failed: 0 });
    expect(await summaryRowsOf(USER_A)).toBe(1);
    expect(await summaryRowsOf(USER_B)).toBe(1);
  });

  it("the log names the user and the error code only, never the amount inside the message", async () => {
    await generateWithFailingDashboardFor(USER_A);

    const logged = vi
      .mocked(console.error)
      .mock.calls.map((call) => String(call[0]))
      .join("\n");

    expect(logged).toContain("cron user failed");
    expect(logged).toContain(USER_A);
    expect(logged).not.toContain(SECRET_AMOUNT);
  });

  it("the route answers 500 with counts only when a user fails, and 200 when every user succeeds", async () => {
    const failing = createApp({ ...testApp.container, budgetClose: budgetCloseWithFailingBudgetsFor(USER_A) });
    const partial = await failing.request("/budget/close", {
      method: "POST",
      headers: { "x-cron-secret": TEST_CRON_SECRET },
    });
    const partialBody = await partial.text();

    expect(partial.status).toBe(500);
    expect(JSON.parse(partialBody)).toEqual({ processed: 1, failed: 1 });
    expect(partialBody).not.toContain(USER_A);

    const ok = await closeBudgets(testApp);

    expect(ok.status).toBe(200);
    expect(await ok.json()).toEqual({ processed: 2, failed: 0 });
  });

  it("the summary route answers 500 with counts only when a user fails", async () => {
    const failing = createApp({ ...testApp.container, summaries: summariesWithFailingDashboardFor(USER_A) });
    const response = await failing.request("/summaries/generate", {
      method: "POST",
      headers: { "x-cron-secret": TEST_CRON_SECRET },
    });
    const body = await response.text();

    expect(response.status).toBe(500);
    expect(JSON.parse(body)).toEqual({ processed: 1, failed: 1 });
    expect(body).not.toContain(USER_A);
  });

  async function setFoodWindowWithLeftover(userId: string): Promise<void> {
    const accountId = await createAccountFor(testApp, userId);
    await callApi(testApp, userId, "PUT", "/budget/categories/food", { limit: "500.00", carryover_window_months: 1 });
    await backdateBudgetStart(testApp, userId, "2026-10-01");
    await postCorrectionFor(testApp, userId, {
      amount: "-200.00",
      category: "food",
      account_id: accountId,
      purchase_date: "2026-10-10",
      competence_month: "2026-10-01",
    });
  }

  function budgetCloseWithFailingBudgetsFor(failingUserId: string) {
    const budgets = failingBudgetsFor(failingUserId);
    return createBudgetCloseService({
      ownerIds: () => listBudgetOwnerIds(testApp.db),
      budgets,
      transactions: testApp.container.transactions,
      clock: testApp.clock,
    });
  }

  async function closeWithFailingBudgetsFor(failingUserId: string) {
    const result = await budgetCloseWithFailingBudgetsFor(failingUserId).closeAll();
    return result.ok ? result.value : null;
  }

  async function closeWithRealBudgets() {
    const response = await closeBudgets(testApp);
    return (await response.json()) as { processed: number; failed: number };
  }

  function failingBudgetsFor(failingUserId: string): BudgetService {
    const real = testApp.container.budgets;
    return {
      ...real,
      get: async (userId) => {
        if (userId === failingUserId) throw new Error(`budget read failed for ${SECRET_AMOUNT}`);
        return real.get(userId);
      },
    };
  }

  function summariesWithFailingDashboardFor(failingUserId: string) {
    return summaryServiceWith(failingDashboardFor(failingUserId));
  }

  async function generateWithFailingDashboardFor(failingUserId: string) {
    const result = await summaryServiceWith(failingDashboardFor(failingUserId)).generateAll();
    return result.ok ? result.value : null;
  }

  async function generateWithRealDashboard() {
    const response = await testApp.app.request("/summaries/generate", {
      method: "POST",
      headers: { "x-cron-secret": TEST_CRON_SECRET },
    });
    return (await response.json()) as { processed: number; failed: number };
  }

  function failingDashboardFor(failingUserId: string): DashboardService {
    return {
      build: async (userId, competenceMonth) => {
        if (userId === failingUserId) throw new Error(`dashboard failed for ${SECRET_AMOUNT}`);
        return testApp.container.dashboard.build(userId, competenceMonth);
      },
      budgetOverview: (userId, competenceMonth) => testApp.container.dashboard.budgetOverview(userId, competenceMonth),
    };
  }

  function summaryServiceWith(dashboard: DashboardService) {
    return createSummaryService({
      ownerIds: () => listSummaryOwnerIds(testApp.db),
      summariesFor: (userId) => createSummaryRepository(testApp.db, userId),
      budgets: testApp.container.budgets,
      dashboard,
      clock: testApp.clock,
    });
  }

  async function reserveOf(userId: string): Promise<string> {
    const response = await callApi(testApp, userId, "GET", "/budget/reserve/movements");
    return ((await response.json()) as { reserve_balance: string }).reserve_balance;
  }

  async function summaryRowsOf(userId: string): Promise<number> {
    const rows = await testApp.db.query(`SELECT id FROM financial_summary WHERE user_id = $1`, [userId]);
    return rows.length;
  }
});
