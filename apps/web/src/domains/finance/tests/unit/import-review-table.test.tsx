import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ImportReviewTable, type ReviewLine } from "@/domains/finance/components/import-review-table";
import { findElement } from "@/shared/tests/support/element-tree";

interface Handlers {
  onClick?: () => void;
  onChange?: (event: { target: { value: string } }) => void;
  value?: string;
  disabled?: boolean;
}

const lineOne: ReviewLine = {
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
};

const lines: ReviewLine[] = [lineOne];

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

const flaggedLines: ReviewLine[] = [{ ...lineOne, id: "line-3", flagged: true }];

afterEach(() => {
  vi.unstubAllGlobals();
});

function tableFor(
  handlers: {
    lines?: ReviewLine[];
    pendingCount?: number;
    onCategoryChange?: () => void;
    onConclude?: () => void;
  } = {},
) {
  return ImportReviewTable({
    lines: handlers.lines ?? lines,
    pendingCount: handlers.pendingCount ?? 0,
    concluding: false,
    onCategoryChange: handlers.onCategoryChange ?? (() => undefined),
    onReview: () => undefined,
    onAcceptCounterpart: () => undefined,
    onRejectCounterpart: () => undefined,
    onConclude: handlers.onConclude ?? (() => undefined),
  });
}

describe("ImportReviewTable", () => {
  it("FS-27 negative test: concluding the review makes no fetch and no inference call", () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const onConclude = vi.fn();

    findElement<Handlers>(tableFor({ onConclude }), "button")?.props.onClick?.();

    expect(onConclude).toHaveBeenCalledOnce();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("leaves the category empty and shows the suggestion as a hint (FS-17)", () => {
    const select = findElement<Handlers>(tableFor(), "select");

    expect(select?.props.value).toBe("");
    expect(renderToStaticMarkup(tableFor())).toContain("Sugerida: Transporte");
  });

  it("blocks the conclusion while a flagged line has no review", () => {
    const markup = renderToStaticMarkup(tableFor({ lines: flaggedLines, pendingCount: 1 }));

    expect(markup).toContain("Revise 1 linha marcada para concluir.");
    expect(markup).toMatch(/disabled=""[^>]*><span[^>]*>Concluir importação/);
  });

  it("reports a category change with the line it belongs to", () => {
    const onCategoryChange = vi.fn();
    const select = findElement<Handlers>(tableFor({ onCategoryChange }), "select");

    select?.props.onChange?.({ target: { value: "housing" } });

    expect(onCategoryChange).toHaveBeenCalledExactlyOnceWith("line-1", "housing");
  });

  it("FS-47: a suggested counterpart shows its account and a confirm action, with no transfer yet", () => {
    const markup = renderToStaticMarkup(tableFor({ lines: suggestedLines }));

    expect(markup).toContain("Confirmar transferência para Poupanca");
  });

  it("confirming a suggested counterpart reports the line it belongs to", () => {
    const onAcceptCounterpart = vi.fn();
    const table = ImportReviewTable({
      lines: suggestedLines,
      pendingCount: 0,
      concluding: false,
      onCategoryChange: () => undefined,
      onReview: () => undefined,
      onAcceptCounterpart,
      onRejectCounterpart: () => undefined,
      onConclude: () => undefined,
    });

    findElement<Handlers>(table, "button")?.props.onClick?.();

    expect(onAcceptCounterpart).toHaveBeenCalledExactlyOnceWith("line-2");
  });
});
