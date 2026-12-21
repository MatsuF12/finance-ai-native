import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  backdateBudgetStart,
  callApi,
  closeBudgets,
  createAccountFor,
  createTestApp,
  postCorrectionFor,
  USER_A,
  type TestApp,
} from "@/app/tests/support/test-app.support";

interface ReserveBody {
  reserve_balance: string;
  movements: { type: string; period_month: string; category: string; amount: string }[];
}

describe("FS-37: reserve movements are listed and add up to the reserve balance", () => {
  let testApp: TestApp;
  let accountId: string;

  beforeEach(async () => {
    testApp = await createTestApp();
    accountId = await createAccountFor(testApp, USER_A);
    await callApi(testApp, USER_A, "PUT", "/budget/categories/food", { limit: "500.00", carryover_window_months: 1 });
    await backdateBudgetStart(testApp, USER_A, "2026-10-01");
    await postCorrectionFor(testApp, USER_A, {
      amount: "-200.00",
      category: "food",
      account_id: accountId,
      purchase_date: "2026-10-10",
      competence_month: "2026-10-01",
    });
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("lists the surplus that moved to the reserve, and the balance equals the movements", async () => {
    testApp.clock.set("2026-12-01");
    await closeBudgets(testApp);

    const body = await reserveMovements();

    expect(body.reserve_balance).toBe("300.00");
    expect(body.movements).toEqual([
      expect.objectContaining({
        type: "surplus_inflow",
        period_month: "2026-10-01",
        category: "food",
        amount: "300.00",
      }),
    ]);
  });

  it("FS-37 negative test: a second close does not list the same surplus twice", async () => {
    testApp.clock.set("2026-12-01");
    await closeBudgets(testApp);
    await closeBudgets(testApp);

    const body = await reserveMovements();

    expect(body.movements).toHaveLength(1);
    expect(body.reserve_balance).toBe("300.00");
  });

  it("an empty reserve lists no movements", async () => {
    const body = await reserveMovements();

    expect(body).toEqual({ reserve_balance: "0.00", movements: [] });
  });

  async function reserveMovements(): Promise<ReserveBody> {
    const response = await callApi(testApp, USER_A, "GET", "/budget/reserve/movements");
    expect(response.status).toBe(200);
    return (await response.json()) as ReserveBody;
  }
});
