import type { Db } from "@/infra/db";
import type { PaidStatementInput, StatementRepository } from "@/domains/finance/ports/statement-repository.port";
import { formatCentsToDecimal } from "@/domains/finance/utils/money.util";

export function createStatementRepository(db: Db, userId: string): StatementRepository {
  return {
    async existsFor(cardId, periodStart) {
      const rows = await db.query(EXISTS_SQL, [userId, cardId, periodStart]);
      return rows.length > 0;
    },
    async insert(input: PaidStatementInput) {
      await db.query(INSERT_SQL, [
        userId,
        input.cardId,
        input.periodStart,
        formatCentsToDecimal(input.totalCents),
        input.paidAt,
        input.paymentTransactionId,
      ]);
    },
  };
}

const EXISTS_SQL = `SELECT 1 FROM statement WHERE user_id = $1 AND card_id = $2 AND period_start = $3`;
const INSERT_SQL = `INSERT INTO statement (user_id, card_id, period_start, total_amount, paid_at, payment_transaction_id)
  VALUES ($1, $2, $3, $4, $5, $6)`;
