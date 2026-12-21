import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Skeleton } from "@/shared/ui/skeleton";

describe("Skeleton", () => {
  it("uses the default height when the caller gives none", () => {
    expect(renderToStaticMarkup(<Skeleton />)).toContain("h-24");
  });

  it("does not keep the default height next to a caller height", () => {
    const markup = renderToStaticMarkup(<Skeleton className="h-5 w-64" />);

    expect(markup).toContain("h-5 w-64");
    expect(markup).not.toContain("h-24");
  });
});
