import { z } from "zod";
import type { Db } from "@/infra/db";
import type { TransactionRepository } from "@/domains/finance/ports/transaction-repository.port";
import {
  categoryDayTotalRowSchema,
  movementRowSchema,
  transactionRowSchema,
  type NewTransaction,
  type StatementPaymentInput,
  type Transaction,
  type TransferLegInput,
} from "@/domains/finance/types/transaction.types";
import { centsField } from "@/domains/finance/types/field.types";
import { formatCentsToDecimal } from "@/domains/finance/utils/money.util";

type PostableInput = NewTransaction | StatementPaymentInput | TransferLegInput;

export function createTransactionRepository(db: Db, userId: string): TransactionRepository {
  return {
    async insert(input: PostableInput): Promise<Transaction> {
      return insertRow(INSERT_TRANSACTION_SQL, input);
    },
    async insertImported(input: NewTransaction | TransferLegInput): Promise<Transaction> {
      return insertRow(INSERT_IMPORTED_SQL, input);
    },
    async listByCompetenceMonth(competenceMonth) {
      return parseTransactions(await db.query(LIST_BY_COMPETENCE_SQL, [userId, competenceMonth]));
    },
    async listByPurchasePeriod(fromDate, untilDate) {
      return parseTransactions(await db.query(LIST_BY_PURCHASE_PERIOD_SQL, [userId, fromDate, untilDate]));
    },
    async sumCardPurchasesThrough(fromDate, throughDate) {
      return z
        .array(cardPurchaseGroupRowSchema)
        .parse(await db.query(SUM_CARD_PURCHASES_THROUGH_SQL, [userId, fromDate, throughDate]));
    },
    async listAccountMovements(accountId, competenceMonth) {
      return z
        .array(movementRowSchema)
        .parse(await db.query(LIST_ACCOUNT_MOVEMENTS_SQL, [userId, accountId, competenceMonth]));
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
      return sumCents(SUM_CARD_CYCLE_SQL, [userId, cardId, periodStart]);
    },
    async listCardCycle(cardId, periodStart) {
      return parseTransactions(await db.query(LIST_CARD_CYCLE_SQL, [userId, cardId, periodStart]));
    },
    async sumUnpaidCardCycles(cardId, cutoffPeriod) {
      return sumCents(SUM_UNPAID_CARD_CYCLES_SQL, [userId, cardId, cutoffPeriod]);
    },
  };

  async function insertRow(sql: string, input: PostableInput): Promise<Transaction> {
    const [transaction] = parseTransactions(
      await db.query(sql, [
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
  }

  async function sumCents(sql: string, params: unknown[]): Promise<number> {
    const [row] = z.array(z.object({ total: centsField() })).parse(await db.query(sql, params));
    return row?.total ?? 0;
  }
}

function parseTransactions(rows: Record<string, unknown>[]): Transaction[] {
  return z.array(transactionRowSchema).parse(rows);
}

const COUNTS_AS_SPEND_SQL = `NOT (type = 'transfer' AND NOT EXISTS (
    SELECT 1 FROM transfer tr
    WHERE tr.user_id = "transaction".user_id AND tr.type = 'external' AND tr.status = 'confirmed'
      AND (tr.outflow_transaction_id = "transaction".id OR tr.inflow_transaction_id = "transaction".id)
  )) AS counts_as_spend`;

const TRANSACTION_COLUMNS = `id, type, origin, confidence_level, account_id, card_id,
  to_char(purchase_date, 'YYYY-MM-DD') AS purchase_date,
  to_char(competence_month, 'YYYY-MM-DD') AS competence_month,
  to_char(statement_period, 'YYYY-MM-DD') AS statement_period,
  amount, description, merchant, location, category, tags, ${COUNTS_AS_SPEND_SQL}, created_at, updated_at`;
const INSERT_TRANSACTION_SQL = `INSERT INTO "transaction" (user_id, type, account_id, card_id, purchase_date, competence_month, statement_period, amount, description, merchant, tags, category, origin)
  VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 'MANUAL') RETURNING ${TRANSACTION_COLUMNS}`;
const INSERT_IMPORTED_SQL = `INSERT INTO "transaction" (user_id, type, account_id, card_id, purchase_date, competence_month, statement_period, amount, description, merchant, tags, category, origin, confidence_level)
  VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 'PDF', 'high') RETURNING ${TRANSACTION_COLUMNS}`;
const LIST_BY_COMPETENCE_SQL = `SELECT ${TRANSACTION_COLUMNS} FROM "transaction" WHERE user_id = $1 AND competence_month = $2 ORDER BY purchase_date, created_at, id`;
const LIST_ACCOUNT_MOVEMENTS_SQL = `SELECT t.id, t.type, to_char(t.purchase_date, 'YYYY-MM-DD') AS purchase_date,
    t.description, t.amount, t.category,
    tr.id AS transfer_id, tr.type AS transfer_type, tr.status AS transfer_status, tr.classification_origin,
    oa.id AS counterpart_account_id, oa.name AS counterpart_account_name
  FROM "transaction" t
  LEFT JOIN transfer tr ON tr.user_id = t.user_id AND (tr.outflow_transaction_id = t.id OR tr.inflow_transaction_id = t.id)
  LEFT JOIN "transaction" ot ON ot.user_id = t.user_id
    AND ot.id = CASE WHEN tr.outflow_transaction_id = t.id THEN tr.inflow_transaction_id ELSE tr.outflow_transaction_id END
  LEFT JOIN account oa ON oa.user_id = t.user_id AND oa.id = ot.account_id
  WHERE t.user_id = $1 AND t.account_id = $2 AND t.competence_month = $3
  ORDER BY t.purchase_date, t.created_at, t.id`;
const LIST_BY_PURCHASE_PERIOD_SQL = `SELECT ${TRANSACTION_COLUMNS} FROM "transaction"
  WHERE user_id = $1 AND purchase_date >= $2 AND purchase_date < $3
  ORDER BY purchase_date, created_at, id`;
const SUM_CARD_PURCHASES_THROUGH_SQL = `SELECT to_char(t.statement_period, 'YYYY-MM-DD') AS statement_period,
    c.closing_day, (c.account_id IS NOT NULL) AS card_linked, SUM(t.amount)::numeric(14,2) AS total
  FROM "transaction" t
  JOIN card c ON c.id = t.card_id AND c.user_id = t.user_id
  WHERE t.user_id = $1 AND t.card_id IS NOT NULL AND t.type <> 'statement_payment'
    AND t.purchase_date >= $2 AND t.purchase_date <= $3
  GROUP BY t.statement_period, c.closing_day, (c.account_id IS NOT NULL)`;
const cardPurchaseGroupRowSchema = z
  .object({
    statement_period: z.string(),
    closing_day: z.number(),
    card_linked: z.boolean(),
    total: centsField(),
  })
  .transform((row) => ({
    statementPeriod: row.statement_period,
    closingDay: row.closing_day,
    cardLinked: row.card_linked,
    amountCents: row.total,
  }));
const FIND_TRANSACTION_SQL = `SELECT ${TRANSACTION_COLUMNS} FROM "transaction" WHERE user_id = $1 AND id = $2`;
const LIST_CARD_CYCLE_SQL = `SELECT ${TRANSACTION_COLUMNS} FROM "transaction"
  WHERE user_id = $1 AND card_id = $2 AND statement_period = $3 AND type <> 'statement_payment'
  ORDER BY purchase_date, created_at, id`;
const SUM_BY_CATEGORY_SQL = `SELECT category, to_char(purchase_date, 'YYYY-MM-DD') AS purchase_date, SUM(amount) AS total
  FROM "transaction" WHERE user_id = $1 AND category IS NOT NULL AND purchase_date >= $2 AND purchase_date < $3
    AND ($4::date IS NULL OR purchase_date <= $4::date)
  GROUP BY category, purchase_date`;
const SUM_CARD_CYCLE_SQL = `SELECT COALESCE(SUM(amount), 0)::numeric(14,2) AS total FROM "transaction"
  WHERE user_id = $1 AND card_id = $2 AND statement_period = $3 AND type <> 'statement_payment'`;
const SUM_UNPAID_CARD_CYCLES_SQL = `SELECT COALESCE(SUM(t.amount), 0)::numeric(14,2) AS total FROM "transaction" t
  WHERE t.user_id = $1 AND t.card_id = $2 AND t.statement_period <= $3::date
    AND NOT EXISTS (
      SELECT 1 FROM statement s
      WHERE s.user_id = t.user_id AND s.card_id = t.card_id AND s.period_start = t.statement_period
    )`;
