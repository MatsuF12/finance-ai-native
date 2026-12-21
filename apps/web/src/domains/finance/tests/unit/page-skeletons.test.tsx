import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  AccountsSkeleton,
  BudgetSkeleton,
  CardsSkeleton,
  DashboardSkeleton,
  ImportsSkeleton,
  TransactionsSkeleton,
  TransfersSkeleton,
} from "@/domains/finance/components/page-skeletons";

describe("page skeletons", () => {
  it("announce busy state with a status text for the screens that had one", () => {
    expect(renderToStaticMarkup(<DashboardSkeleton />)).toContain("Carregando painel.");
    expect(renderToStaticMarkup(<AccountsSkeleton />)).toContain("Carregando contas.");
  });

  it("reserve the final layout heights so the content does not jump", () => {
    expect(renderToStaticMarkup(<AccountsSkeleton />)).toContain("h-[224px]");
    expect(renderToStaticMarkup(<CardsSkeleton />)).toContain("h-[299px]");
    expect(renderToStaticMarkup(<DashboardSkeleton />)).toContain("h-[283px]");
    expect(renderToStaticMarkup(<TransactionsSkeleton />)).toContain("h-[461px]");
    expect(renderToStaticMarkup(<ImportsSkeleton />)).toContain("h-[371px]");
    expect(renderToStaticMarkup(<BudgetSkeleton />)).toContain("h-[678px]");
    expect(renderToStaticMarkup(<TransfersSkeleton />)).toContain("h-[120px]");
  });

  it("hides the placeholder blocks from assistive technology", () => {
    expect(renderToStaticMarkup(<CardsSkeleton />)).toContain('aria-hidden="true"');
    expect(renderToStaticMarkup(<TransactionsSkeleton />)).toContain('aria-hidden="true"');
  });
});
