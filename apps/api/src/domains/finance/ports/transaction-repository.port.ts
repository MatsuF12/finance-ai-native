import type {
  CategoryDayTotal,
  NewTransaction,
  StatementPaymentInput,
  Transaction,
} from "@/domains/finance/types/transaction.types";

export interface TransactionRepository {
  insert(input: NewTransaction | StatementPaymentInput): Promise<Transaction>;
  listByCompetenceMonth(competenceMonth: string): Promise<Transaction[]>;
  findById(id: string): Promise<Transaction | null>;
  // Purchases dated in [fromDate, untilDate). throughDate, when set, also caps the purchase date.
  sumByCategory(fromDate: string, untilDate: string, throughDate: string | null): Promise<CategoryDayTotal[]>;
  sumCardCycle(cardId: string, periodStart: string): Promise<number>;
}
