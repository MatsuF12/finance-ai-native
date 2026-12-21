import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AccountList, AccountsScreen } from "@/domains/finance/components/accounts-screen";
import type { AccountItem } from "@/domains/finance/types/finance-api.types";

const ACCOUNT = {
  id: "acc-1",
  name: "Conta principal",
  institution: "Nubank",
  type: "checking_account",
  actual_balance: "1000.00",
  projected_balance: "900.00",
} as unknown as AccountItem;

const noop = () => undefined;

describe("AccountsScreen", () => {
  it("shows the institution filter and the new account button", () => {
    const markup = renderToStaticMarkup(<AccountsScreen token="session-token" />);

    expect(markup).toContain("Contas");
    expect(markup).toContain("Filtrar por instituição");
    expect(markup).toContain("Nova conta");
  });

  it("keeps the create form hidden by default", () => {
    const markup = renderToStaticMarkup(<AccountsScreen token="session-token" />);

    expect(markup).not.toContain("Nome da conta");
    expect(markup).not.toContain("Cadastrar conta");
  });

  it("FS-46 negative test: the create form has no parent account field", () => {
    const markup = renderToStaticMarkup(<AccountsScreen token="session-token" />);

    expect(markup.toLowerCase()).not.toContain("conta pai");
    expect(markup.toLowerCase()).not.toContain("parent");
  });
});

describe("AccountList", () => {
  it("shows the loading skeleton while accounts load", () => {
    const markup = renderToStaticMarkup(<AccountList state={{ status: "loading" }} filtered={false} onCreate={noop} />);

    expect(markup).toContain("Carregando contas.");
  });

  it("lists the existing accounts", () => {
    const markup = renderToStaticMarkup(
      <AccountList state={{ status: "ready", data: [ACCOUNT] }} filtered={false} onCreate={noop} />,
    );

    expect(markup).toContain("Conta principal");
    expect(markup).toContain("Nubank");
    expect(markup).not.toContain("Você ainda não tem contas");
  });

  it("shows the empty state with a button to create the first account", () => {
    const markup = renderToStaticMarkup(
      <AccountList state={{ status: "ready", data: [] }} filtered={false} onCreate={noop} />,
    );

    expect(markup).toContain("Você ainda não tem contas. Cadastre a primeira.");
    expect(markup).toContain("Nova conta");
  });

  it("shows a filter-specific message when a filter hides every account", () => {
    const markup = renderToStaticMarkup(<AccountList state={{ status: "ready", data: [] }} filtered onCreate={noop} />);

    expect(markup).toContain("Nenhuma conta encontrada para este filtro.");
    expect(markup).not.toContain("Você ainda não tem contas");
  });
});
