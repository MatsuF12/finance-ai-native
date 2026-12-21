import type { CardPurchaseGroup } from "@/domains/finance/utils/daily-allowance.util";
import type {
  AccountMovement,
  CategoryDayTotal,
  NewTransaction,
  StatementPaymentInput,
  Transaction,
  TransferLegInput,
} from "@/domains/finance/types/transaction.types";

export interface TransactionRepository {
  insert(input: NewTransaction | StatementPaymentInput | TransferLegInput): Promise<Transaction>;
  insertImported(input: NewTransaction | TransferLegInput): Promise<Transaction>;
  listByCompetenceMonth(competenceMonth: string): Promise<Transaction[]>;
  listByPurchasePeriod(fromDate: string, untilDate: string): Promise<Transaction[]>;
  sumCardPurchasesThrough(fromDate: string, throughDate: string): Promise<CardPurchaseGroup[]>;
  listAccountMovements(accountId: string, competenceMonth: string): Promise<AccountMovement[]>;
  findById(id: string): Promise<Transaction | null>;
  sumByCategory(fromDate: string, untilDate: string, throughDate: string | null): Promise<CategoryDayTotal[]>;
  sumCardCycle(cardId: string, periodStart: string): Promise<number>;
  listCardCycle(cardId: string, periodStart: string): Promise<Transaction[]>;
  sumUnpaidCardCycles(cardId: string, cutoffPeriod: string): Promise<number>;
}
