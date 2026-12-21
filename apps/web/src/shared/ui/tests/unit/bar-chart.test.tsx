import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BarChart } from "@/shared/ui/bar-chart";

describe("BarChart", () => {
  const items = [
    { label: "17/12", value: 28740 },
    { label: "18/12", value: 3800 },
  ];

  it("gives each bar a focusable img with the formatted value and no native title", () => {
    const markup = renderToStaticMarkup(<BarChart items={items} label="Gastos por dia" />);

    expect(markup).toContain('aria-label="17/12: R$ 287,40"');
    expect(markup).toContain('aria-label="18/12: R$ 38,00"');
    expect(markup.match(/tabindex="0"/g)).toHaveLength(2);
    expect(markup).not.toContain("<title>");
  });

  it("renders the tooltip hidden until a bar is active", () => {
    const markup = renderToStaticMarkup(<BarChart items={items} label="Gastos por dia" />);

    expect(markup).toContain('role="tooltip"');
    expect(markup).toContain("hidden");
    expect(markup).not.toContain("R$ 287,40</span>");
  });
});
