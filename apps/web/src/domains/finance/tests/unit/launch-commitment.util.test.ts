import { describe, expect, it } from "vitest";
import type { CommitmentItem } from "@/domains/finance/types/finance-api.types";
import { launchBodyOf, plannedAmountText } from "@/domains/finance/utils/launch-commitment.util";

const commitment: CommitmentItem = {
  id: "11111111-1111-4111-8111-111111111111",
  plan_id: "22222222-2222-4222-8222-222222222222",
  description: "Netflix",
  number: 2,
  count: 6,
  amount: "-39.90",
  planned_date: "2026-12-10",
  status: "planned",
};

const values = { accountId: "acc-1", amount: "39,90", purchaseDate: "2026-12-11" };

describe("launchBodyOf", () => {
  it("posts an expense on the chosen account, linked to the planned row (FS-39)", () => {
    expect(launchBodyOf(commitment, values)).toEqual({
      ok: true,
      body: {
        type: "normal",
        direction: "expense",
        description: "Netflix",
        merchant: null,
        amount: "39.90",
        purchase_date: "2026-12-11",
        competence_month: "2026-12-01",
        statement_period: null,
        card_id: null,
        account_id: "acc-1",
        category: null,
        installment_id: commitment.id,
        tags: [],
      },
    });
  });

  it("refuses to post without an account, with a zero amount, or without a date", () => {
    expect(launchBodyOf(commitment, { ...values, accountId: "" })).toEqual({
      ok: false,
      message: "Escolha a conta que pagou.",
    });
    expect(launchBodyOf(commitment, { ...values, amount: "0" })).toEqual({
      ok: false,
      message: "Informe o valor pago, como 42,50.",
    });
    expect(launchBodyOf(commitment, { ...values, purchaseDate: "" })).toEqual({
      ok: false,
      message: "Informe a data do pagamento.",
    });
  });
});

describe("plannedAmountText", () => {
  it("starts the amount field with the planned value, positive, in pt-BR", () => {
    expect(plannedAmountText("-39.90")).toBe("39,90");
    expect(plannedAmountText("-1200.00")).toBe("1200,00");
  });
});
