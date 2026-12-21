import { centsToDecimal, parseAmountInput } from "@/domains/finance/utils/amount-input.util";
import type { CommitmentItem, NewTransactionBody } from "@/domains/finance/types/finance-api.types";
import { monthOf } from "@/domains/finance/utils/month.util";

export interface LaunchValues {
  accountId: string;
  amount: string;
  purchaseDate: string;
}

export type LaunchOutcome = { ok: true; body: NewTransactionBody } | { ok: false; message: string };

export function plannedAmountText(decimal: string): string {
  return Math.abs(Number(decimal)).toFixed(2).replace(".", ",");
}

export function launchBodyOf(commitment: CommitmentItem, values: LaunchValues): LaunchOutcome {
  if (values.accountId === "") return { ok: false, message: "Escolha a conta que pagou." };
  const cents = parseAmountInput(values.amount);
  if (cents === null) return { ok: false, message: "Informe o valor pago, como 42,50." };
  if (values.purchaseDate === "") return { ok: false, message: "Informe a data do pagamento." };
  return {
    ok: true,
    body: {
      type: "normal",
      direction: "expense",
      description: commitment.description,
      merchant: null,
      amount: centsToDecimal(cents),
      purchase_date: values.purchaseDate,
      competence_month: monthOf(values.purchaseDate),
      statement_period: null,
      card_id: null,
      account_id: values.accountId,
      category: null,
      installment_id: commitment.id,
      tags: [],
    },
  };
}
