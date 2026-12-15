import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AccountsScreen } from "@/domains/finance/components/accounts-screen";

describe("AccountsScreen", () => {
  it("shows the institution filter and the create form", () => {
    const markup = renderToStaticMarkup(<AccountsScreen token="session-token" />);

    expect(markup).toContain("Contas");
    expect(markup).toContain("Filtrar por instituição");
    expect(markup).toContain("Nova conta");
  });

  it("FS-46 negative test: the create form has no parent account field", () => {
    const markup = renderToStaticMarkup(<AccountsScreen token="session-token" />);

    expect(markup.toLowerCase()).not.toContain("conta pai");
    expect(markup.toLowerCase()).not.toContain("parent");
  });
});
