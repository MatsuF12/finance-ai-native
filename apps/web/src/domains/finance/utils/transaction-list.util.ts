import type { AccountItem, CardItem, TransactionItem } from "@/domains/finance/types/finance-api.types";
import { categoryLabel } from "@/domains/finance/utils/category-label.util";

export interface TransactionFilter {
  source: string;
  category: string;
}

export const NO_FILTER: TransactionFilter = { source: "", category: "" };

export function filterTransactions(transactions: TransactionItem[], filter: TransactionFilter): TransactionItem[] {
  return transactions.filter(
    (transaction) => matchesSource(transaction, filter.source) && matchesCategory(transaction, filter.category),
  );
}

export function sourceLabelOf(transaction: TransactionItem, accounts: AccountItem[], cards: CardItem[]): string {
  if (transaction.card_id !== null) return cards.find((card) => card.id === transaction.card_id)?.name ?? "Cartão";
  if (transaction.account_id !== null) {
    return accounts.find((account) => account.id === transaction.account_id)?.name ?? "Conta";
  }
  return "Sem conta vinculada";
}

export function typeLabelOf(type: TransactionItem["type"]): string | null {
  return TYPE_LABELS[type] ?? null;
}

export function categoryTextOf(transaction: TransactionItem): string {
  return transaction.category === null ? "Sem categoria" : categoryLabel(transaction.category);
}

function matchesSource(transaction: TransactionItem, source: string): boolean {
  if (source === "") return true;
  const [kind, id = ""] = source.split(":");
  return kind === "account" ? transaction.account_id === id : transaction.card_id === id;
}

function matchesCategory(transaction: TransactionItem, category: string): boolean {
  return category === "" || transaction.category === category;
}

const TYPE_LABELS: Partial<Record<TransactionItem["type"], string>> = {
  correction: "Correção",
  statement_payment: "Pagamento de fatura",
  transfer: "Transferência",
};
