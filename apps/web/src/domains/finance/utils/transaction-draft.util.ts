import { centsToDecimal, parseAmountInput, parseSignedAmountInput } from "@/domains/finance/utils/amount-input.util";
import type { CardItem, NewTransactionBody } from "@/domains/finance/types/finance-api.types";
import type { CategoryName } from "@/domains/finance/utils/category-label.util";
import { monthOf, shiftCompetenceMonth } from "@/domains/finance/utils/month.util";
import { statementCycleOf } from "@/domains/finance/utils/statement-cycle.util";

export interface TransactionDraft {
  direction: "expense" | "income" | "correction";
  description: string;
  merchant: string;
  amount: string;
  purchaseDate: string;
  competenceMonth: string | null;
  source: string;
  category: CategoryName | "";
  installmentId: string;
}

export type DraftResult = { ok: true; body: NewTransactionBody } | { ok: false; message: string };

export type TransactionSource = { kind: "account"; id: string } | { kind: "card"; card: CardItem };

export function emptyDraftOf(today: string): TransactionDraft {
  return {
    direction: "expense",
    description: "",
    merchant: "",
    amount: "",
    purchaseDate: today,
    competenceMonth: null,
    source: "",
    category: "",
    installmentId: "",
  };
}

export function competenceMonthOf(draft: TransactionDraft): string {
  return draft.competenceMonth ?? monthOf(draft.purchaseDate);
}

export function competenceOptionsOf(today: string): string[] {
  const current = monthOf(today);
  return Array.from({ length: 13 }, (_, index) => shiftCompetenceMonth(current, 1 - index));
}

export function sourceOf(value: string, cards: CardItem[]): TransactionSource | null {
  const [kind, id = ""] = value.split(":");
  if (kind === "account" && id !== "") return { kind, id };
  if (kind !== "card") return null;
  const card = cards.find((candidate) => candidate.id === id);
  return card === undefined ? null : { kind, card };
}

export function buildTransactionBody(draft: TransactionDraft, cards: CardItem[]): DraftResult {
  const description = draft.description.trim();
  if (description === "") return { ok: false, message: "Informe a descrição do lançamento." };
  const isCorrection = draft.direction === "correction";
  const amountCents = isCorrection ? parseSignedAmountInput(draft.amount) : parseAmountInput(draft.amount);
  if (amountCents === null) {
    return {
      ok: false,
      message: isCorrection
        ? "Informe um valor diferente de zero, com sinal se for tirar, como -42,50."
        : "Informe um valor positivo, como 42,50.",
    };
  }
  const source = sourceOf(draft.source, cards);
  if (source === null) return { ok: false, message: "Escolha a conta ou o cartão." };

  const merchant = draft.merchant.trim();
  const statementPeriod =
    source.kind === "card" ? statementCycleOf(draft.purchaseDate, source.card.closing_day).start : null;
  return {
    ok: true,
    body: {
      type: isCorrection ? "correction" : "normal",
      direction: draft.direction === "correction" ? null : draft.direction,
      description,
      merchant: merchant === "" ? null : merchant,
      amount: centsToDecimal(amountCents),
      purchase_date: draft.purchaseDate,
      competence_month: competenceMonthOf(draft),
      statement_period: statementPeriod,
      card_id: source.kind === "card" ? source.card.id : null,
      account_id: source.kind === "account" ? source.id : null,
      category: draft.category === "" ? null : draft.category,
      installment_id: draft.installmentId === "" ? null : draft.installmentId,
      tags: [],
    },
  };
}
