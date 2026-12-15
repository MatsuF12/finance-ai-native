import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SummaryList } from "@/domains/finance/components/summary-list";
import type { SummaryItem } from "@/domains/finance/types/finance-api.types";

const summary: SummaryItem = {
  id: "11111111-1111-4111-8111-111111111111",
  summary_date: "2026-12-01",
  competence_month: "2026-12-01",
  spend_left: "750.00",
  month_total: "750.00",
  commitments_total: "0.00",
  reserve_balance: "0.00",
};

describe("SummaryList", () => {
  it("lists each in-app summary with its day and the spend-left figure, read only", () => {
    const markup = renderToStaticMarkup(<SummaryList items={[summary]} />);

    expect(markup).toContain("01/12");
    expect(markup).toContain("Quanto posso gastar");
    expect(markup).toContain("R$");
    expect(markup).not.toContain("<button");
    expect(markup).not.toContain("<input");
  });
});
