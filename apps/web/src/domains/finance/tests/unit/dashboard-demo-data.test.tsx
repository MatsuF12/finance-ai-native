import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import DashboardDemoPanel from "@/domains/finance/demo/dashboard-demo-panel";
import {
  DEMO_ACCOUNTS,
  DEMO_BUDGET,
  DEMO_DASHBOARD,
  DEMO_SUMMARIES,
  demoCommitmentsOf,
} from "@/domains/finance/demo/dashboard-demo-data";

function cents(decimal: string): number {
  return Math.round(Number(decimal) * 100);
}

describe("dashboard demo data", () => {
  it("keeps the budget consistent: limits sum to 8.000 and spending to 2.340", () => {
    const limits = DEMO_BUDGET.categories.reduce((sum, item) => sum + cents(item.limit), 0);
    const spent = DEMO_DASHBOARD.categories.reduce((sum, item) => sum + cents(item.spent), 0);

    expect(limits).toBe(cents("8000.00"));
    expect(spent).toBe(cents(DEMO_DASHBOARD.month_total));
  });

  it("keeps the commitments and the amount left consistent", () => {
    const committed = DEMO_DASHBOARD.commitments.reduce((sum, item) => sum + cents(item.amount), 0);
    const left = cents("8000.00") - cents(DEMO_DASHBOARD.month_total) + committed;

    expect(committed).toBe(cents(DEMO_DASHBOARD.commitments_total));
    expect(left).toBe(cents(DEMO_DASHBOARD.spend_left));
  });

  it("dates every transaction inside the competence month", () => {
    for (const transaction of DEMO_DASHBOARD.transactions) {
      expect(transaction.purchase_date.startsWith("2026-12-")).toBe(true);
      expect(transaction.competence_month).toBe(DEMO_DASHBOARD.competence_month);
    }
  });

  it("lists only the commitments up to March 2027 in the three-month horizon", () => {
    const short = demoCommitmentsOf("3m");
    const all = demoCommitmentsOf("all");

    expect(short.items.some((item) => item.description === "Plano de saúde")).toBe(false);
    expect(all.items.some((item) => item.description === "Plano de saúde")).toBe(true);
    expect(cents(all.total)).toBeLessThan(cents(short.total));
  });

  it("uses only fictitious identifiers the API would never issue", () => {
    for (const account of DEMO_ACCOUNTS) expect(account.id.startsWith("d0000000-")).toBe(true);
    for (const summary of DEMO_SUMMARIES) expect(summary.id.startsWith("s0000000-")).toBe(true);
  });
});

describe("dashboard demo panel", () => {
  it("labels itself as a demonstration and says nothing is saved", () => {
    const markup = renderToStaticMarkup(<DashboardDemoPanel />);

    expect(markup).toContain("Demonstração");
    expect(markup).toContain("Nada é salvo, enviado nem alterado.");
    expect(markup).toContain('role="note"');
  });

  it("renders the same dashboard tiles as the live screen", () => {
    const markup = renderToStaticMarkup(<DashboardDemoPanel />);

    expect(markup).toContain("Painel");
    expect(markup).toContain("Ações rápidas");
    expect(markup).toContain("Resumo");
  });
});
