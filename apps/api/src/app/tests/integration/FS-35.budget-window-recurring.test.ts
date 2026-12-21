import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  callApi,
  createAccountFor,
  createTestApp,
  dashboardFor,
  TEST_CRON_SECRET,
  USER_A,
  type TestApp,
} from "@/app/tests/support/test-app.support";

const DECEMBER = "2026-12-01";

interface CommitmentsBody {
  total: string;
  items: { id: string; planned_date: string; amount: string; status: string }[];
}

describe("FS-35: commitments follow the budget period and recurring fixed costs", () => {
  let testApp: TestApp;
  let accountId: string;

  beforeEach(async () => {
    testApp = await createTestApp({ today: DECEMBER });
    accountId = await createAccountFor(testApp, USER_A);
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("a custom period from day 5 counts the commitments between real dates, across the month break", async () => {
    await setPeriodStart(5);
    for (const date of ["2026-12-04", "2026-12-05", "2027-01-04", "2027-01-05", "2027-03-04", "2027-03-05"]) {
      await declareInstallment({ first_planned_date: date });
    }

    const month = await commitments("month");
    const threeMonths = await commitments("3m");
    const all = await commitments("all");

    expect(month.items.map((item) => item.planned_date)).toEqual(["2026-12-05", "2027-01-04"]);
    expect(threeMonths.items.map((item) => item.planned_date)).toEqual([
      "2026-12-05",
      "2027-01-04",
      "2027-01-05",
      "2027-03-04",
    ]);
    expect(all.items.map((item) => item.planned_date)).toEqual([
      "2026-12-05",
      "2027-01-04",
      "2027-01-05",
      "2027-03-04",
      "2027-03-05",
    ]);
  });

  it("FS-35 negative test: the dashboard commitments use the same custom period, not the calendar month", async () => {
    await setPeriodStart(5);
    await declareInstallment({ first_planned_date: "2026-12-04", total_amount: "-40.00" });
    await declareInstallment({ first_planned_date: "2026-12-20", total_amount: "-60.00" });

    const dashboard = await dashboardFor(testApp, USER_A, DECEMBER);

    expect(dashboard.commitments_total).toBe("-60.00");
  });

  it("a recurring fixed cost counts as a commitment until a posting settles its row, and never twice", async () => {
    const plan = await declareRecurring({ description: "Netflix", total_amount: "-60.00", installment_count: 6 });
    const firstRow = plan[0];

    const before = await dashboardFor(testApp, USER_A, DECEMBER);
    const posted = await postSettlement(firstRow?.id ?? "");
    const after = await dashboardFor(testApp, USER_A, DECEMBER);
    const remaining = await commitments("all");

    expect(plan.map((row) => row.amount)).toEqual(["-10.00", "-10.00", "-10.00", "-10.00", "-10.00", "-10.00"]);
    expect(before.commitments_total).toBe("-10.00");
    expect(before.spend_left).toBe("-10.00");
    expect(posted.status).toBe(201);
    expect(after.month_total).toBe("-10.00");
    expect(after.commitments_total).toBe("0.00");
    expect(after.spend_left).toBe("-10.00");
    expect(remaining.items).toHaveLength(5);
  });

  it("refuses a recurring kind outside the allowed values", async () => {
    const response = await callApi(testApp, USER_A, "POST", "/installments", {
      description: "Academia",
      card_id: null,
      total_amount: "-90.00",
      installment_count: 3,
      first_planned_date: "2026-12-10",
      kind: "weekly",
    });

    expect(response.status).toBe(400);
  });

  it("FS-22 summary of a custom period names the budget month that holds today", async () => {
    await setPeriodStart(5);
    testApp.clock.set("2026-12-03");

    await testApp.app.request("/summaries/generate", {
      method: "POST",
      headers: { "x-cron-secret": TEST_CRON_SECRET },
    });
    const rows = (await (await callApi(testApp, USER_A, "GET", "/summaries")).json()) as {
      summary_date: string;
      competence_month: string;
    }[];

    expect(rows).toEqual([expect.objectContaining({ summary_date: "2026-12-03", competence_month: "2026-11-01" })]);
  });

  async function setPeriodStart(startDay: number): Promise<void> {
    const response = await callApi(testApp, USER_A, "PUT", "/budget/period", { start_day: startDay });
    expect(response.status).toBe(200);
  }

  async function declareInstallment(overrides: Record<string, unknown>) {
    return callApi(testApp, USER_A, "POST", "/installments", {
      description: "Compra parcelada",
      card_id: null,
      total_amount: "-10.00",
      installment_count: 1,
      ...overrides,
    });
  }

  async function declareRecurring(body: Record<string, unknown>): Promise<{ id: string; amount: string }[]> {
    const response = await callApi(testApp, USER_A, "POST", "/installments", {
      card_id: null,
      first_planned_date: "2026-12-10",
      kind: "recurring",
      ...body,
    });
    expect(response.status).toBe(201);
    return (await response.json()) as { id: string; amount: string }[];
  }

  async function postSettlement(installmentId: string) {
    return callApi(testApp, USER_A, "POST", "/transactions", {
      type: "normal",
      direction: "expense",
      description: "Netflix dezembro",
      amount: "10.00",
      purchase_date: "2026-12-10",
      competence_month: DECEMBER,
      account_id: accountId,
      installment_id: installmentId,
    });
  }

  async function commitments(horizon: "month" | "3m" | "all"): Promise<CommitmentsBody> {
    const response = await callApi(
      testApp,
      USER_A,
      "GET",
      `/commitments?competence_month=${DECEMBER}&horizon=${horizon}`,
    );
    return (await response.json()) as CommitmentsBody;
  }
});
