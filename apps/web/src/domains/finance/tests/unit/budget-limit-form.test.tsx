import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { BudgetLimitForm } from "@/domains/finance/components/budget-limit-form";
import { useBudgetEditor } from "@/domains/finance/hooks/use-budget-editor";
import type { Envelope } from "@/domains/finance/utils/budget-envelope.util";

vi.mock("@/domains/finance/hooks/use-budget-editor", () => ({
  useBudgetEditor: vi.fn(),
}));

const envelope = { category: "food", budget: null, position: null } as unknown as Envelope;

function editorWith(pending: boolean) {
  vi.mocked(useBudgetEditor).mockReturnValue({
    saveCategory: async () => true,
    saveStartDay: async () => true,
    pending,
    message: null,
  });
}

describe("BudgetLimitForm while saving", () => {
  it("shows Salvando… with aria-busy and a disabled button during the save", () => {
    editorWith(true);

    const markup = renderToStaticMarkup(
      <BudgetLimitForm envelope={envelope} token="session" onSaved={() => undefined} onCancel={() => undefined} />,
    );

    expect(markup).toContain("Salvando…");
    expect(markup).not.toContain(">Salvar<");
    expect(markup).toContain('aria-busy="true"');
    expect(markup).toContain('disabled=""');
  });

  it("shows Salvar, not busy and enabled when no save is in flight", () => {
    editorWith(false);

    const markup = renderToStaticMarkup(
      <BudgetLimitForm envelope={envelope} token="session" onSaved={() => undefined} onCancel={() => undefined} />,
    );

    expect(markup).toContain(">Salvar<");
    expect(markup).toContain('aria-busy="false"');
    expect(markup).not.toContain('disabled=""');
  });
});
