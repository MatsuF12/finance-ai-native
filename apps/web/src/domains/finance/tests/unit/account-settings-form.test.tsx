import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AccountSettingsForm } from "@/domains/finance/components/account-settings-form";
import { resolveBankChange } from "@/domains/finance/components/bank-select";
import { settingsFormToBody, type AccountFormValues } from "@/domains/finance/utils/account-form.util";
import type { AccountDetail } from "@/domains/finance/types/finance-api.types";

const BANKS = [
  { id: "itau", name: "Itaú" },
  { id: "nubank", name: "Nubank" },
];

const ACCOUNT = {
  id: "account-1",
  name: "Conta corrente",
  institution: "Nubank",
  type: "checking_account",
} as unknown as AccountDetail;

const VALUES: AccountFormValues = {
  name: "Conta corrente",
  institution: "",
  type: "checking_account",
  anchorBalance: "",
  anchorCutoffDate: "",
};

describe("resolveBankChange", () => {
  it("maps a name from the list to its bank option", () => {
    expect(resolveBankChange(BANKS, "Nubank")).toEqual({ option: "nubank", name: "Nubank" });
  });

  it("maps a name outside the list to Outro keeping the typed name", () => {
    expect(resolveBankChange(BANKS, "Banco Antigo")).toEqual({ option: "outro", name: "Banco Antigo" });
  });
});

describe("AccountSettingsForm", () => {
  it("renders the bank selector while the list loads", () => {
    const markup = renderToStaticMarkup(<AccountSettingsForm account={ACCOUNT} token="token" onSaved={() => undefined} />);

    expect(markup).toContain("Carregando bancos...");
    expect(markup).toContain('value="Conta corrente"');
  });
});

describe("settingsFormToBody institution", () => {
  it("sends institution as null when the bank is empty", () => {
    const outcome = settingsFormToBody(VALUES);

    expect(outcome).toEqual({
      ok: true,
      body: { name: "Conta corrente", institution: null, type: "checking_account" },
    });
  });
});
