import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { renderAssistantMarkdown } from "@/domains/finance/utils/assistant-markdown.util";

function html(text: string): string {
  return renderToStaticMarkup(createElement("div", null, ...renderAssistantMarkdown(text)));
}

describe("renderAssistantMarkdown", () => {
  it("renders **bold** and *italic* as strong and em", () => {
    expect(html("Total: **R$ 10** e *hoje*.")).toBe("<div><p>Total: <strong>R$ 10</strong> e <em>hoje</em>.</p></div>");
  });

  it("does not treat a lone asterisk with spaces around it as emphasis", () => {
    expect(html("2 * 3 * 4")).toBe("<div><p>2 * 3 * 4</p></div>");
  });

  it("renders lines starting with '* ' as a list", () => {
    expect(html("Gastos:\n* Mercado\n* Lazer")).toBe(
      '<div><p>Gastos:</p><ul class="list-disc space-y-1 pl-5"><li>Mercado</li><li>Lazer</li></ul></div>',
    );
  });

  it("renders lines starting with '- ' as a list", () => {
    expect(html("- **Pix**: R$ 5\n- Boleto")).toBe(
      '<div><ul class="list-disc space-y-1 pl-5"><li><strong>Pix</strong>: R$ 5</li><li>Boleto</li></ul></div>',
    );
  });

  it("splits paragraphs on blank lines and keeps single line breaks", () => {
    expect(html("Primeira linha\nsegunda linha\n\nOutro parágrafo")).toBe(
      "<div><p>Primeira linha<br/>segunda linha</p><p>Outro parágrafo</p></div>",
    );
  });

  it("shows script tags as text and never executes them", () => {
    const markup = html("<script>alert(1)</script> **oi**");

    expect(markup).not.toContain("<script>");
    expect(markup).toContain("&lt;script&gt;alert(1)&lt;/script&gt; <strong>oi</strong>");
  });

  it("keeps text without markdown unchanged", () => {
    expect(html("Li 2 lançamentos.")).toBe("<div><p>Li 2 lançamentos.</p></div>");
  });
});
