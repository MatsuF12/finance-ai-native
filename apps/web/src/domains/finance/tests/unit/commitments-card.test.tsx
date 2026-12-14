import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CommitmentsCard } from "@/domains/finance/components/commitments-card";
import type { CommitmentItem } from "@/domains/finance/types/finance-api.types";

const planned: CommitmentItem = {
  id: "11111111-1111-4111-8111-111111111111",
  plan_id: "22222222-2222-4222-8222-222222222222",
  description: "Notebook",
  number: 2,
  count: 3,
  amount: "-100.00",
  planned_date: "2026-12-05",
  status: "planned",
};

const orphan: CommitmentItem = { ...planned, id: "33333333-3333-4333-8333-333333333333", status: "orphan" };

describe("CommitmentsCard", () => {
  it("lists each commitment with its date, amount and status label", () => {
    const markup = render([planned]);

    expect(markup).toContain("05/12");
    expect(markup).toContain("Notebook");
    expect(markup).toContain("R$");
    expect(markup).toContain("Planejada");
  });

  it("FS-39 negative test: an orphan installment shows the orphan label, not the planned one", () => {
    const markup = render([orphan]);

    expect(markup).toContain("Órfã, confirmar");
    expect(markup).not.toContain("Planejada");
  });

  it("shows the empty text when the month has no commitments", () => {
    const markup = render([]);

    expect(markup).toContain("Nenhum compromisso neste mês.");
  });
});

function render(items: CommitmentItem[]): string {
  return renderToStaticMarkup(<CommitmentsCard items={items} total="-100.00" onOpenAll={() => undefined} />);
}
