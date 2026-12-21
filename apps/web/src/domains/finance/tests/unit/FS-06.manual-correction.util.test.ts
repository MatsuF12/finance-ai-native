import { describe, expect, it } from "vitest";
import { centsToDecimal, parseSignedAmountInput } from "@/domains/finance/utils/amount-input.util";
import {
  buildTransactionBody,
  emptyDraftOf,
  type TransactionDraft,
} from "@/domains/finance/utils/transaction-draft.util";

const correction: TransactionDraft = {
  ...emptyDraftOf("2026-12-17"),
  direction: "correction",
  description: "Ajuste de saldo",
  amount: "-42,5",
  source: "account:acc-1",
};

describe("FS-06: manual correction body", () => {
  it("sends a correction with its sign and no direction", () => {
    expect(buildTransactionBody(correction, [])).toMatchObject({
      ok: true,
      body: { type: "correction", direction: null, amount: "-42.50", account_id: "acc-1" },
    });
  });

  it("accepts a positive correction too", () => {
    expect(buildTransactionBody({ ...correction, amount: "42,50" }, [])).toMatchObject({
      ok: true,
      body: { type: "correction", amount: "42.50" },
    });
  });

  it("FS-06 negative test: a zero correction is refused before it reaches the API", () => {
    expect(buildTransactionBody({ ...correction, amount: "0,00" }, [])).toEqual({
      ok: false,
      message: "Informe um valor diferente de zero, com sinal se for tirar, como -42,50.",
    });
  });

  it("refuses a minus sign on an expense, which is always positive", () => {
    expect(buildTransactionBody({ ...correction, direction: "expense", amount: "-42,5" }, [])).toMatchObject({
      ok: false,
    });
  });
});

describe("FS-06: signed amount text", () => {
  it("reads a leading minus as a negative amount in cents", () => {
    expect(parseSignedAmountInput("-1.234,56")).toBe(-123456);
    expect(parseSignedAmountInput("42")).toBe(4200);
  });

  it("formats negative cents with the sign in front of the whole amount", () => {
    expect(centsToDecimal(-123456)).toBe("-1234.56");
    expect(centsToDecimal(-5000)).toBe("-50.00");
  });
});
