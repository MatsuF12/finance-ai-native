import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { BudgetCategoryForm } from "@/domains/finance/components/budget-category-form";
import { budgetCategoryOf } from "@/domains/finance/tests/support/finance-fixtures";
import type { Envelope } from "@/domains/finance/utils/budget-envelope.util";

vi.mock("@/domains/finance/hooks/use-budget-editor", () => ({
  postBudgetCategory: async () => "saved",
  putCategoryBudget: async () => true,
}));

const noop = () => undefined;

function render(envelope: Envelope | null) {
  return renderToStaticMarkup(
    <BudgetCategoryForm envelope={envelope} token="session" onSaved={noop} onCancel={noop} />,
  );
}

describe("BudgetCategoryForm", () => {
  it("creates a category with name, optional limit and carryover window", () => {
    const markup = render(null);

    expect(markup).toContain("Nome da categoria");
    expect(markup).toContain("Limite mensal (R$, opcional)");
    expect(markup).toContain('value="3"');
    expect(markup).toContain(">Criar categoria<");
    expect(markup).not.toContain("Uso da reserva em estouro");
  });

  it("edits an existing limit with its current values and no name field", () => {
    const envelope = {
      category: "food",
      budget: budgetCategoryOf({ category: "food", limit: "800.00", carryover_window_months: 6 }),
      position: null,
    } as unknown as Envelope;
    const markup = render(envelope);

    expect(markup).not.toContain("Nome da categoria");
    expect(markup).toContain('value="800,00"');
    expect(markup).toContain('value="6"');
    expect(markup).toContain("Uso da reserva em estouro");
    expect(markup).toContain(">Salvar<");
  });
});
