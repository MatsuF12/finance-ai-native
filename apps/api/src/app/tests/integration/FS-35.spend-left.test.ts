import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  backdateBudgetStart,
  callApi,
  createAccountFor,
  createTestApp,
  dashboardFor,
  postCorrectionFor,
  USER_A,
  type TestApp,
} from "@/app/tests/support/test-app.support";

const NOVEMBER = "2026-11-01";

interface CommitmentsBody {
  total: string;
  items: { planned_date: string; amount: string; status: string }[];
}

describe("FS-35: spend left and future payments card", () => {
  let testApp: TestApp;
  let accountId: string;

  beforeEach(async () => {
    testApp = await createTestApp();
    accountId = await createAccountFor(testApp, USER_A);
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("FS-35: income 5.000, expenses 1.000, carryover 200 and commitments 300 give R$ 3.900", async () => {
    await callApi(testApp, USER_A, "PUT", "/budget/categories/food", { limit: "500.00", carryover_window_months: 1 });
    await backdateBudgetStart(testApp, USER_A, "2026-10-01");
    await postCorrectionFor(testApp, USER_A, {
      amount: "-300.00",
      category: "food",
      account_id: accountId,
      purchase_date: "2026-10-10",
      competence_month: "2026-10-01",
    });
    await postCorrectionFor(testApp, USER_A, { amount: "5000.00", account_id: accountId });
    await postCorrectionFor(testApp, USER_A, { amount: "-1000.00", account_id: accountId });
    await declareInstallments({ total_amount: "-300.00", installment_count: 1, first_planned_date: "2026-11-20" });

    const dashboard = await dashboardFor(testApp, USER_A, NOVEMBER);

    expect(dashboard.carryover).toBe("200.00");
    expect(dashboard.commitments_total).toBe("-300.00");
    expect(dashboard.spend_left).toBe("3900.00");
  });

  it("FS-35 negative test: the month card stops at the end of the financial month", async () => {
    await declareInstallments({ total_amount: "-200.00", installment_count: 2, first_planned_date: "2026-11-30" });

    const monthOnly = await commitments("month");
    const threeMonths = await commitments("3m");

    expect(monthOnly.items.map((item) => item.planned_date)).toEqual(["2026-11-30"]);
    expect(threeMonths.items.map((item) => item.planned_date)).toEqual(["2026-11-30", "2026-12-30"]);
  });

  it("lists the next three months, or everything, from the financial month on", async () => {
    await declareInstallments({ total_amount: "-300.00", installment_count: 3, first_planned_date: "2026-11-05" });
    await declareInstallments({ total_amount: "-50.00", installment_count: 1, first_planned_date: "2027-06-05" });

    const threeMonths = await commitments("3m");
    const all = await commitments("all");

    expect(threeMonths.items).toHaveLength(3);
    expect(all.items).toHaveLength(4);
    expect(all.total).toBe("-350.00");
  });

  async function declareInstallments(body: Record<string, unknown>): Promise<void> {
    const response = await callApi(testApp, USER_A, "POST", "/installments", {
      description: "Compra parcelada",
      card_id: null,
      ...body,
    });
    expect(response.status).toBe(201);
  }

  async function commitments(horizon: "month" | "3m" | "all"): Promise<CommitmentsBody> {
    const response = await callApi(
      testApp,
      USER_A,
      "GET",
      `/commitments?competence_month=${NOVEMBER}&horizon=${horizon}`,
    );
    return (await response.json()) as CommitmentsBody;
  }
});
