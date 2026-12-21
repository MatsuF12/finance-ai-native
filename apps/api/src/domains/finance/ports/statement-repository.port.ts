import type { CycleRow } from "@/domains/finance/types/card-statement.types";

export interface PaidStatementInput {
  cardId: string;
  periodStart: string;
  totalCents: number;
  paidAt: string;
  paymentTransactionId: string;
}

export interface StatementRepository {
  existsFor(cardId: string, periodStart: string): Promise<boolean>;
  insert(input: PaidStatementInput): Promise<void>;
  listCycles(cardId: string, currentPeriod: string): Promise<CycleRow[]>;
}
