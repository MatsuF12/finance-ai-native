import type {
  CategoryDayTotal,
  NewTransaction,
  StatementPaymentInput,
  Transaction,
  TransferLegInput,
} from "@/domains/finance/types/transaction.types";

export interface TransactionRepository {
  insert(input: NewTransaction | StatementPaymentInput | TransferLegInput): Promise<Transaction>;
  // A transaction or leg posted from a confirmed PDF line: origin PDF, confidence high (2026-12-11 00:01).
  insertImported(input: NewTransaction | TransferLegInput): Promise<Transaction>;
  listByCompetenceMonth(competenceMonth: string): Promise<Transaction[]>;
  findById(id: string): Promise<Transaction | null>;
  // Purchases dated in [fromDate, untilDate). throughDate, when set, also caps the purchase date.
  sumByCategory(fromDate: string, untilDate: string, throughDate: string | null): Promise<CategoryDayTotal[]>;
  sumCardCycle(cardId: string, periodStart: string): Promise<number>;
  // Purchases of a card in cycles up to cutoffPeriod that no paid statement covers (FS-45).
  sumUnpaidCardCycles(cardId: string, cutoffPeriod: string): Promise<number>;
}
