import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CreateAccountForm } from "@/domains/finance/components/create-account-form";

describe("CreateAccountForm", () => {
  it("offers the bank select in place of the free text bank field", () => {
    const markup = renderToStaticMarkup(<CreateAccountForm token="session-token" onCreated={() => undefined} />);

    expect(markup).toContain("Banco (rótulo opcional)");
    expect(markup).toContain("Carregando bancos...");
    expect(markup).not.toContain("Nome do banco");
  });
});
