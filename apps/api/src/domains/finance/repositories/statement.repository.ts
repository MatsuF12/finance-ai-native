import { z } from "zod";
import type { Db } from "@/infra/db";
import type { PaidStatementInput, StatementRepository } from "@/domains/finance/ports/statement-repository.port";
import { cycleRowSchema } from "@/domains/finance/types/card-statement.types";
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
    async listCycles(cardId, currentPeriod) {
      return z.array(cycleRowSchema).parse(await db.query(LIST_CYCLES_SQL, [userId, cardId, currentPeriod]));
    },
  };
}

const EXISTS_SQL = `SELECT 1 FROM statement WHERE user_id = $1 AND card_id = $2 AND period_start = $3`;
const INSERT_SQL = `INSERT INTO statement (user_id, card_id, period_start, total_amount, paid_at, payment_transaction_id)
  VALUES ($1, $2, $3, $4, $5, $6)`;
const LIST_CYCLES_SQL = `WITH periods AS (
    SELECT DISTINCT statement_period AS period_start FROM "transaction"
    WHERE user_id = $1 AND card_id = $2 AND statement_period IS NOT NULL
    UNION SELECT period_start FROM statement WHERE user_id = $1 AND card_id = $2
    UNION SELECT $3::date
  ), purchases AS (
    SELECT statement_period AS period_start, SUM(amount)::numeric(14,2) AS total, COUNT(*)::int AS n
    FROM "transaction"
    WHERE user_id = $1 AND card_id = $2 AND type <> 'statement_payment' AND statement_period IS NOT NULL
    GROUP BY statement_period
  )
  SELECT to_char(periods.period_start, 'YYYY-MM-DD') AS period_start,
    COALESCE(purchases.total, 0)::numeric(14,2) AS purchases_total,
    COALESCE(purchases.n, 0)::int AS purchase_count,
    to_char(statement.paid_at, 'YYYY-MM-DD') AS paid_at,
    statement.total_amount AS paid_total,
    imported.statement_total AS imported_total
  FROM periods
  LEFT JOIN purchases ON purchases.period_start = periods.period_start
  LEFT JOIN statement ON statement.user_id = $1 AND statement.card_id = $2 AND statement.period_start = periods.period_start
  LEFT JOIN LATERAL (
    SELECT pdf_import.statement_total FROM pdf_import
    WHERE pdf_import.user_id = $1 AND pdf_import.card_id = $2 AND pdf_import.period_start = periods.period_start
      AND pdf_import.status = 'confirmed'
    ORDER BY pdf_import.created_at LIMIT 1
  ) imported ON true
  ORDER BY periods.period_start DESC`;
