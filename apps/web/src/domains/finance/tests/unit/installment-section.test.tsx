import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { InstallmentSection } from "@/domains/finance/components/installment-section";
import type { InstallmentGroup } from "@/domains/finance/types/finance-api.types";

const group: InstallmentGroup = {
  plan_id: "33333333-3333-4333-8333-333333333333",
  description: "Geladeira",
  count: 3,
  total: "-300.00",
  paid_count: 1,
  remaining: "-200.00",
  next_due_date: "2027-01-10",
  installments: [
    { id: "i1", number: 1, amount: "-100.00", planned_date: "2026-12-10", actual_date: "2026-12-10", status: "paid" },
    { id: "i2", number: 2, amount: "-100.00", planned_date: "2027-01-10", actual_date: null, status: "planned" },
    { id: "i3", number: 3, amount: "-100.00", planned_date: "2027-02-10", actual_date: null, status: "orphan" },
  ],
};

describe("InstallmentSection", () => {
  it("FS-39: shows the empty state for a card with no plan, not an unavailable state", () => {
    const markup = renderToStaticMarkup(
      <InstallmentSection cardId="card-1" groups={[]} token={null} onChanged={() => undefined} />,
    );

    expect(markup).toContain("Nenhum parcelamento neste cartão");
    expect(markup).not.toContain("indisponíveis");
    expect(markup).not.toContain("ainda não vincula");
  });

  it("shows how many installments are paid, what is still open, and each row's status", () => {
    const markup = renderToStaticMarkup(
      <InstallmentSection cardId="card-1" groups={[group]} token={null} onChanged={() => undefined} />,
    );

    expect(markup).toContain("1 de 3 pagas");
    expect(markup).toContain("próxima: 10/01");
    expect(markup).toContain("Paga em 10/12");
    expect(markup).toContain("Planejada");
    expect(markup).toContain("Órfã, confirmar");
  });

  it("opens the declaration form from a button, with its fields labelled", () => {
    const markup = renderToStaticMarkup(
      <InstallmentSection cardId="card-1" groups={[]} token={null} onChanged={() => undefined} />,
    );

    expect(markup).toContain("Novo parcelamento");
    expect(markup).toContain('aria-expanded="false"');
  });
});
