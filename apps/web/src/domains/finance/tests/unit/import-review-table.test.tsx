import { Children, isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ImportReviewTable, type ReviewLine } from "@/domains/finance/components/import-review-table";

interface Props {
  children?: ReactNode;
  onClick?: () => void;
  onChange?: (event: { target: { value: string } }) => void;
  value?: string;
}

const lines: ReviewLine[] = [
  {
    id: "line-1",
    purchaseDate: "2026-12-06",
    description: "POSTO SHELL",
    amount: "-80.00",
    flagged: false,
    reviewed: false,
    suggestedCategory: "transport",
    category: null,
    counterpartName: null,
    counterpartStatus: "none",
  },
];

const suggestedLines: ReviewLine[] = [
  {
    id: "line-2",
    purchaseDate: "2026-12-05",
    description: "TRANSFERENCIA PARA POUPANCA",
    amount: "-100.00",
    flagged: false,
    reviewed: false,
    suggestedCategory: null,
    category: null,
    counterpartName: "Poupanca",
    counterpartStatus: "suggested",
  },
];

afterEach(() => {
  vi.unstubAllGlobals();
});

// The table has no hooks, so its element tree can be walked without rendering.
function findElement(node: ReactNode, type: string): ReactElement<Props> | null {
  for (const child of Children.toArray(node)) {
    if (!isValidElement<Props>(child)) continue;
    if (child.type === type) return child;
    const found = findElement(child.props.children, type);
    if (found !== null) return found;
  }
  return null;
}

function tableFor(handlers: { onCategoryChange?: () => void; onSave?: () => void } = {}) {
  return ImportReviewTable({
    lines,
    onCategoryChange: handlers.onCategoryChange ?? (() => undefined),
    onReview: () => undefined,
    onConfirmCounterpart: () => undefined,
    onSave: handlers.onSave ?? (() => undefined),
  });
}

describe("ImportReviewTable", () => {
  it("FS-27 negative test: saving the review makes no fetch and no inference call", () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const onSave = vi.fn();

    findElement(tableFor({ onSave }), "button")?.props.onClick?.();

    expect(onSave).toHaveBeenCalledOnce();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("selects the suggested category of each row", () => {
    const select = findElement(tableFor(), "select");

    expect(select?.props.value).toBe("transport");
  });

  it("shows the suggested category next to the row", () => {
    const markup = renderToStaticMarkup(
      <ImportReviewTable
        lines={lines}
        onCategoryChange={() => undefined}
        onReview={() => undefined}
        onConfirmCounterpart={() => undefined}
        onSave={() => undefined}
      />,
    );

    expect(markup).toContain("Sugestão: Transporte");
    expect(markup).toContain("POSTO SHELL");
  });

  it("reports a category change with the line it belongs to", () => {
    const onCategoryChange = vi.fn();
    const select = findElement(tableFor({ onCategoryChange }), "select");

    select?.props.onChange?.({ target: { value: "housing" } });

    expect(onCategoryChange).toHaveBeenCalledExactlyOnceWith("line-1", "housing");
  });

  it("FS-47: a suggested counterpart shows its account and a confirm action, with no transfer yet", () => {
    const markup = renderToStaticMarkup(
      <ImportReviewTable
        lines={suggestedLines}
        onCategoryChange={() => undefined}
        onReview={() => undefined}
        onConfirmCounterpart={() => undefined}
        onSave={() => undefined}
      />,
    );

    expect(markup).toContain("Confirmar transferência para Poupanca");
  });

  it("confirming a suggested counterpart reports the line it belongs to", () => {
    const onConfirmCounterpart = vi.fn();
    const table = ImportReviewTable({
      lines: suggestedLines,
      onCategoryChange: () => undefined,
      onReview: () => undefined,
      onConfirmCounterpart,
      onSave: () => undefined,
    });

    findElement(table, "button")?.props.onClick?.();

    expect(onConfirmCounterpart).toHaveBeenCalledExactlyOnceWith("line-2");
  });
});
