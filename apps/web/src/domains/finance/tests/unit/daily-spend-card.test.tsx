import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DailySpendCard } from "@/domains/finance/components/daily-spend-card";
import { formatBrl } from "@/domains/finance/utils/format.util";
import { accountOf, dashboardOf } from "@/domains/finance/tests/support/finance-fixtures";

const period = { from: "2026-12-01", until: "2027-01-01" };
const today = "2026-12-17";

describe("DailySpendCard", () => {
  it("asks for an account when there is none yet", () => {
    const markup = renderToStaticMarkup(
      <DailySpendCard accounts={[]} dashboard={dashboardOf()} period={period} today={today} />,
    );

    expect(markup).toContain("Cadastre uma conta para ver quanto pode gastar hoje.");
  });

  it("shows the figure the API computed, with the days left in the period", () => {
    const markup = renderToStaticMarkup(
      <DailySpendCard
        accounts={[accountOf()]}
        dashboard={dashboardOf({ daily_allowance: "33.33" })}
        period={period}
        today={today}
      />,
    );

    expect(markup).toContain(formatBrl("33.33"));
    expect(markup).not.toContain("Acima do disponível");
    expect(markup).toContain("em 15 dias");
  });

  it("negative state: a negative figure stays visible and labelled as above what is available", () => {
    const markup = renderToStaticMarkup(
      <DailySpendCard
        accounts={[accountOf({ projected_balance: "100.00" })]}
        dashboard={dashboardOf({ daily_allowance: "-13.34" })}
        period={period}
        today={today}
      />,
    );

    expect(markup).toContain(formatBrl("-13.34"));
    expect(markup).toContain("Acima do disponível");
  });

  it("says the figure is only available in the current period when the API gives none", () => {
    const markup = renderToStaticMarkup(
      <DailySpendCard
        accounts={[accountOf()]}
        dashboard={dashboardOf({ daily_allowance: null })}
        period={period}
        today={today}
      />,
    );

    expect(markup).toContain("Disponível apenas no período atual.");
  });
});
