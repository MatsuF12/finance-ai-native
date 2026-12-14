import { z } from "zod";
import type { Db } from "@/infra/db";
import type { TransactionRepository } from "@/domains/finance/ports/transaction-repository.port";
import { transactionRowSchema, type NewCorrection, type Transaction } from "@/domains/finance/types/transaction.types";
import { formatCentsToDecimal } from "@/domains/finance/utils/money.util";

export function createTransactionRepository(db: Db, userId: string): TransactionRepository {
  return {
    async insert(input: NewCorrection): Promise<Transaction> {
      const [transaction] = parseTransactions(
        await db.query(INSERT_TRANSACTION_SQL, [
          userId,
          input.accountId,
          input.cardId,
          input.purchaseDate,
          input.competenceMonth,
          input.statementPeriod,
          formatCentsToDecimal(input.amountCents),
          input.description,
          input.merchant,
          input.tags,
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
  amount, description, merchant, location, tags, created_at, updated_at`;
const INSERT_TRANSACTION_SQL = `INSERT INTO "transaction" (user_id, account_id, card_id, purchase_date, competence_month, statement_period, amount, description, merchant, tags, type, origin)
  VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'correction', 'MANUAL') RETURNING ${TRANSACTION_COLUMNS}`;
const LIST_BY_COMPETENCE_SQL = `SELECT ${TRANSACTION_COLUMNS} FROM "transaction" WHERE user_id = $1 AND competence_month = $2 ORDER BY purchase_date, created_at, id`;
const FIND_TRANSACTION_SQL = `SELECT ${TRANSACTION_COLUMNS} FROM "transaction" WHERE user_id = $1 AND id = $2`;
