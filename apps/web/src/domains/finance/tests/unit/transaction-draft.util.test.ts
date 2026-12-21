import { describe, expect, it } from "vitest";
import {
  buildTransactionBody,
  emptyDraftOf,
  type TransactionDraft,
} from "@/domains/finance/utils/transaction-draft.util";

const draft: TransactionDraft = {
  ...emptyDraftOf("2026-12-17"),
  description: " Mercado ",
  amount: "42,5",
  source: "account:acc-1",
};

describe("buildTransactionBody", () => {
  it("builds the request body from the typed amount, trimmed description and chosen account", () => {
    const result = buildTransactionBody(draft, []);

    expect(result).toMatchObject({
      ok: true,
      body: {
        type: "normal",
        direction: "expense",
        description: "Mercado",
        merchant: null,
        amount: "42.50",
        account_id: "acc-1",
        card_id: null,
        statement_period: null,
        category: null,
      },
    });
  });

  it("asks for a positive amount instead of sending a wrong one", () => {
    expect(buildTransactionBody({ ...draft, amount: "42.50" }, [])).toEqual({
      ok: false,
      message: "Informe um valor positivo, como 42,50.",
    });
  });
});

describe("buildTransactionBody installment link", () => {
  it("sends the chosen planned row as installment_id, so the row settles and stops counting", () => {
    const result = buildTransactionBody({ ...draft, installmentId: "inst-1" }, []);

    expect(result).toMatchObject({ ok: true, body: { installment_id: "inst-1" } });
  });

  it("sends a null installment_id when the entry is a new expense", () => {
    expect(buildTransactionBody(draft, [])).toMatchObject({ ok: true, body: { installment_id: null } });
  });
});
