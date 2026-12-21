import { describe, expect, it } from "vitest";
import {
  accountFormToCreateBody,
  EMPTY_ACCOUNT_FORM,
  parseBalanceDecimal,
  realignFormToBody,
  settingsFormToBody,
  type AccountFormValues,
} from "@/domains/finance/utils/account-form.util";

const base: AccountFormValues = { ...EMPTY_ACCOUNT_FORM, name: "Conta corrente" };

describe("parseBalanceDecimal", () => {
  it("reads pt-BR balances, negatives included", () => {
    expect(parseBalanceDecimal("4.000,00")).toBe("4000.00");
    expect(parseBalanceDecimal("-150,5")).toBe("-150.50");
    expect(parseBalanceDecimal("4000")).toBe("4000.00");
  });

  it("refuses a dot without a comma, because 1.500 is ambiguous", () => {
    expect(parseBalanceDecimal("1.500")).toBeNull();
    expect(parseBalanceDecimal("4000.00")).toBeNull();
  });
});

describe("accountFormToCreateBody", () => {
  it("creates with no anchor when the balance and the cut are blank", () => {
    expect(accountFormToCreateBody(base)).toEqual({
      ok: true,
      body: {
        name: "Conta corrente",
        institution: null,
        type: "checking_account",
        anchor_balance: null,
        anchor_cutoff_date: null,
      },
    });
  });

  it("FS-42: a non-zero anchor needs its cut date", () => {
    const outcome = accountFormToCreateBody({ ...base, anchorBalance: "4.000,00" });

    expect(outcome).toMatchObject({ ok: false, errors: { anchorCutoffDate: expect.any(String) } });
  });

  it("accepts a non-zero anchor with its cut date", () => {
    const outcome = accountFormToCreateBody({
      ...base,
      institution: "  Nubank ",
      anchorBalance: "4.000,00",
      anchorCutoffDate: "2026-09-01",
    });

    expect(outcome).toMatchObject({
      ok: true,
      body: { institution: "Nubank", anchor_balance: "4000.00", anchor_cutoff_date: "2026-09-01" },
    });
  });

  it("refuses a blank name", () => {
    expect(accountFormToCreateBody({ ...base, name: "  " })).toMatchObject({
      ok: false,
      errors: { name: expect.any(String) },
    });
  });
});

describe("realignFormToBody", () => {
  it("FS-42: realignment always sends the anchor with its cut date", () => {
    expect(realignFormToBody({ ...base, anchorBalance: "1.000,00" })).toMatchObject({
      ok: false,
      errors: { anchorCutoffDate: expect.any(String) },
    });
    expect(realignFormToBody({ ...base, anchorCutoffDate: "2026-10-01" })).toMatchObject({
      ok: false,
      errors: { anchorBalance: expect.any(String) },
    });
  });

  it("builds the realignment body from the new anchor and cut", () => {
    expect(realignFormToBody({ ...base, anchorBalance: "1.000,00", anchorCutoffDate: "2026-10-01" })).toEqual({
      ok: true,
      body: { anchor_balance: "1000.00", anchor_cutoff_date: "2026-10-01" },
    });
  });
});

describe("settingsFormToBody", () => {
  it("FS-49: sends the label fields only, never a balance", () => {
    const outcome = settingsFormToBody({ ...base, institution: "Caixa", type: "salary_account" });

    expect(outcome).toEqual({
      ok: true,
      body: { name: "Conta corrente", institution: "Caixa", type: "salary_account" },
    });
  });
});
