import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ImportsScreen } from "@/domains/finance/components/imports-screen";

describe("ImportsScreen", () => {
  it("shows a skeleton while the accounts load, never the empty bank card", () => {
    const markup = renderToStaticMarkup(<ImportsScreen token="session-token" />);

    expect(markup).toContain("animate-pulse");
    expect(markup).not.toContain("Adicionar banco");
    expect(markup).not.toContain("Cadastre o banco para vincular o PDF");
  });
});
