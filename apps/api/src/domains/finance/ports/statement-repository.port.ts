export interface PaidStatementInput {
  cardId: string;
  periodStart: string;
  totalCents: number;
  paidAt: string;
  paymentTransactionId: string;
}

export interface StatementRepository {
  // A statement row exists only once it is paid.
  existsFor(cardId: string, periodStart: string): Promise<boolean>;
  insert(input: PaidStatementInput): Promise<void>;
}
