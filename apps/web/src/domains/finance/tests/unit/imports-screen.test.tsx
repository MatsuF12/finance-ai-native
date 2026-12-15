import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ImportsScreen } from "@/domains/finance/components/imports-screen";

describe("ImportsScreen", () => {
  it("offers the empty bank card to register a new bank", () => {
    const markup = renderToStaticMarkup(<ImportsScreen token="session-token" />);

    expect(markup).toContain("Importar");
    expect(markup).toContain("Adicionar banco");
  });

  it("FS-48 negative test: nothing is confirmed before a file is queued", () => {
    const markup = renderToStaticMarkup(<ImportsScreen token="session-token" />);

    expect(markup).not.toContain("Confirmar");
  });
});
