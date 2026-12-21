import type { CardItem } from "@/domains/finance/types/finance-api.types";

export interface InvoiceSelection {
  cardId: string;
  cycle: string;
}

export interface InvoiceFields {
  card_id: string;
  statement_period: string;
}

export type InvoiceFieldsOutcome = { ok: true; fields: InvoiceFields | null } | { ok: false; message: string };

const CYCLE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function invoiceFieldsOf(selection: InvoiceSelection): InvoiceFieldsOutcome {
  if (selection.cardId === "") return { ok: true, fields: null };
  if (!CYCLE_PATTERN.test(selection.cycle)) return { ok: false, message: "Informe o início do ciclo da fatura." };
  return { ok: true, fields: { card_id: selection.cardId, statement_period: selection.cycle } };
}

export function cardsForAccount(cards: CardItem[], accountId: string): CardItem[] {
  return cards.filter((card) => card.account_id === accountId || card.account_id === null);
}

export function pdfFromDrop(files: readonly File[]): File | null {
  return files.find((file) => file.type === "application/pdf") ?? null;
}
