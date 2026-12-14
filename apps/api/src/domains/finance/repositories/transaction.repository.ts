import { z } from "zod";
import type { Db } from "@/infra/db";
import type { TransactionRepository } from "@/domains/finance/ports/transaction-repository.port";
import {
  categoryDayTotalRowSchema,
  transactionRowSchema,
  type NewTransaction,
  type StatementPaymentInput,
  type Transaction,
} from "@/domains/finance/types/transaction.types";
import { centsField } from "@/domains/finance/types/field.types";
import { formatCentsToDecimal } from "@/domains/finance/utils/money.util";

export function createTransactionRepository(db: Db, userId: string): TransactionRepository {
  return {
    async insert(input: NewTransaction | StatementPaymentInput): Promise<Transaction> {
      const [transaction] = parseTransactions(
        await db.query(INSERT_TRANSACTION_SQL, [
          userId,
          input.type,
          input.accountId,
          input.cardId,
          input.purchaseDate,
          input.competenceMonth,
          input.statementPeriod,
          formatCentsToDecimal(input.amountCents),
          input.description,
          input.merchant,
          input.tags,
          input.category,
        ]),
      );
      if (transaction === undefined) throw new Error('INSERT INTO "transaction" returned no row');
      return transaction;
    },
    async listByCompetenceMonth(competenceMonth) {
      return parseTransactions(await db.query(LIST_BY_COMPETENCE_SQL, [userId, competenceMonth]));
    },
    async findById(id) {
      const [transaction] = parseTransactions(await db.query(FIND_TRANSACTION_SQL, [userId, id]));
      return transaction ?? null;
    },
    async sumByCategory(fromDate, untilDate, throughDate) {
      return z
        .array(categoryDayTotalRowSchema)
        .parse(await db.query(SUM_BY_CATEGORY_SQL, [userId, fromDate, untilDate, throughDate]));
    },
    async sumCardCycle(cardId, periodStart) {
      const [row] = z
        .array(z.object({ total: centsField() }))
        .parse(await db.query(SUM_CARD_CYCLE_SQL, [userId, cardId, periodStart]));
      return row?.total ?? 0;
    },
  };
}

function parseTransactions(rows: Record<string, unknown>[]): Transaction[] {
  return z.array(transactionRowSchema).parse(rows);
}

// Dates come back as text, so the driver's timezone handling does not shift them.
const TRANSACTION_COLUMNS = `id, type, origin, confidence_level, account_id, card_id,
  to_char(purchase_date, 'YYYY-MM-DD') AS purchase_date,
  to_char(competence_month, 'YYYY-MM-DD') AS competence_month,
  to_char(statement_period, 'YYYY-MM-DD') AS statement_period,
  amount, description, merchant, location, category, tags, created_at, updated_at`;
const INSERT_TRANSACTION_SQL = `INSERT INTO "transaction" (user_id, type, account_id, card_id, purchase_date, competence_month, statement_period, amount, description, merchant, tags, category, origin)
  VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 'MANUAL') RETURNING ${TRANSACTION_COLUMNS}`;
const LIST_BY_COMPETENCE_SQL = `SELECT ${TRANSACTION_COLUMNS} FROM "transaction" WHERE user_id = $1 AND competence_month = $2 ORDER BY purchase_date, created_at, id`;
const FIND_TRANSACTION_SQL = `SELECT ${TRANSACTION_COLUMNS} FROM "transaction" WHERE user_id = $1 AND id = $2`;
// Budget periods cut by purchase date, not by competence month (FS-36). throughDate is optional: null sums the whole range.
const SUM_BY_CATEGORY_SQL = `SELECT category, to_char(purchase_date, 'YYYY-MM-DD') AS purchase_date, SUM(amount) AS total
  FROM "transaction" WHERE user_id = $1 AND category IS NOT NULL AND purchase_date >= $2 AND purchase_date < $3
    AND ($4::date IS NULL OR purchase_date <= $4::date)
  GROUP BY category, purchase_date`;
// Card purchases of one statement cycle. The payment itself has no card_id, so it is never summed here.
const SUM_CARD_CYCLE_SQL = `SELECT COALESCE(SUM(amount), 0)::numeric(14,2) AS total FROM "transaction"
  WHERE user_id = $1 AND card_id = $2 AND statement_period = $3 AND type <> 'statement_payment'`;
