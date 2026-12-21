import { describe, expect, it } from "vitest";
import {
  accountTotalsOf,
  busiestCategoryOf,
  dailySpendOf,
  goalTotalsOf,
  nextDueOf,
  percentOf,
} from "@/domains/finance/utils/dashboard-metrics.util";
import type { CommitmentItem } from "@/domains/finance/types/finance-api.types";
import { accountOf, categoryOf, transactionOf } from "@/domains/finance/tests/support/finance-fixtures";

describe("dashboard metrics", () => {
  it("sums projected and real account balances in cents", () => {
    const totals = accountTotalsOf([
      accountOf({ projected_balance: "100.00", actual_balance: "250.50" }),
      accountOf({ projected_balance: "-20.00", actual_balance: "0.00" }),
    ]);

    expect(totals).toEqual({ projectedCents: 8000, realCents: 25050 });
  });

  it("totals spent and limit over the envelopes, with the percent used", () => {
    const totals = goalTotalsOf([
      categoryOf({ spent: "300.00", limit: "500.00" }),
      categoryOf({ category: "transport", spent: "100.00", limit: "500.00" }),
    ]);

    expect(totals).toEqual({ spentCents: 40000, limitCents: 100000, percent: 40 });
  });

  it("picks the envelope closest to its limit", () => {
    const busiest = busiestCategoryOf([
      categoryOf({ spent: "250.00", limit: "500.00" }),
      categoryOf({ category: "transport", spent: "90.00", limit: "100.00" }),
    ]);

    expect(busiest?.category).toBe("transport");
  });

  it("gives one bar per day from the period start to today, counting only spending", () => {
    const transactions = [
      transactionOf({ purchase_date: "2026-12-01", amount: "-50.00" }),
      transactionOf({ purchase_date: "2026-12-02", amount: "1000.00", type: "normal" }),
      transactionOf({ purchase_date: "2026-12-03", amount: "-20.00", type: "correction" }),
      transactionOf({ purchase_date: "2026-12-03", amount: "-999.00", type: "transfer" }),
    ];

    expect(dailySpendOf(transactions, "2026-12-01", "2026-12-03")).toEqual([
      { date: "2026-12-01", cents: 5000 },
      { date: "2026-12-02", cents: 0 },
      { date: "2026-12-03", cents: 2000 },
    ]);
  });

  it("returns the next unpaid commitment on or after today", () => {
    const next = nextDueOf(
      [
        commitmentOf({ id: "a", planned_date: "2026-12-20" }),
        commitmentOf({ id: "b", planned_date: "2026-12-15" }),
        commitmentOf({ id: "c", planned_date: "2026-12-16", status: "paid" }),
        commitmentOf({ id: "d", planned_date: "2026-12-01" }),
      ],
      "2026-12-10",
    );

    expect(next?.id).toBe("b");
  });

  it("gives zero percent when there is no limit to compare with", () => {
    expect(percentOf(1, 0)).toBe(0);
    expect(percentOf(1, 3)).toBe(33);
  });
});

function commitmentOf(overrides: Partial<CommitmentItem> = {}): CommitmentItem {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    plan_id: "22222222-2222-4222-8222-222222222222",
    description: "Notebook",
    number: 1,
    count: 3,
    amount: "-100.00",
    planned_date: "2026-12-05",
    status: "planned",
    ...overrides,
  };
}
