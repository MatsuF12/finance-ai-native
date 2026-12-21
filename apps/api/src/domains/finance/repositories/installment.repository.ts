import { z } from "zod";
import type { Db } from "@/infra/db";
import type { InstallmentRepository } from "@/domains/finance/ports/installment-repository.port";
import {
  cardInstallmentRowSchema,
  installmentRowSchema,
  type Installment,
} from "@/domains/finance/types/installment.types";
import { centsField } from "@/domains/finance/types/field.types";
import { formatCentsToDecimal } from "@/domains/finance/utils/money.util";
import type { CommitmentWindow } from "@/domains/finance/utils/installment-plan.util";

export function createInstallmentRepository(db: Db, userId: string): InstallmentRepository {
  return {
    async insertPlan(plan, drafts) {
      return parseInstallments(
        await db.query(INSERT_PLAN_SQL, [
          userId,
          plan.cardId,
          plan.description,
          formatCentsToDecimal(plan.totalCents),
          plan.installmentCount,
          plan.kind,
          plan.clientKey,
          drafts.map((draft) => draft.number),
          drafts.map((draft) => formatCentsToDecimal(draft.amountCents)),
          drafts.map((draft) => draft.plannedDate),
        ]),
      );
    },
    async findByClientKey(clientKey) {
      return parseInstallments(await db.query(FIND_BY_CLIENT_KEY_SQL, [userId, clientKey]));
    },
    async listCommitments(window: CommitmentWindow) {
      return parseInstallments(await db.query(LIST_COMMITMENTS_SQL, [userId, window.from, window.until]));
    },
    async listPlannedByCard(cardId) {
      return parseInstallments(await db.query(LIST_PLANNED_BY_CARD_SQL, [userId, cardId]));
    },
    async listByCard(cardId) {
      return z.array(cardInstallmentRowSchema).parse(await db.query(LIST_BY_CARD_SQL, [userId, cardId]));
    },
    async sumUncoveredDue(throughDate) {
      const [row] = z
        .array(z.object({ total: centsField() }))
        .parse(await db.query(SUM_UNCOVERED_DUE_SQL, [userId, throughDate]));
      return row?.total ?? 0;
    },
    async findById(id) {
      const [row] = parseInstallments(await db.query(FIND_INSTALLMENT_SQL, [userId, id]));
      return row ?? null;
    },
    async settle(id, settlementTransactionId, actualDate) {
      const [row] = parseInstallments(await db.query(SETTLE_SQL, [userId, id, settlementTransactionId, actualDate]));
      return row ?? null;
    },
  };
}

function parseInstallments(rows: Record<string, unknown>[]): Installment[] {
  return z.array(installmentRowSchema).parse(rows);
}

const INSTALLMENT_COLUMNS = `id, installment_plan_id, number, planned_amount, to_char(planned_date, 'YYYY-MM-DD') AS planned_date, status`;
const INSERT_PLAN_SQL = `WITH plan AS (
    INSERT INTO installment_plan (user_id, card_id, description, total_amount, installment_count, kind, client_key)
    VALUES ($1, $2, $3, $4, $5, $6, $7)
    ON CONFLICT (user_id, client_key) DO NOTHING
    RETURNING id, description, installment_count
  ), inserted AS (
    INSERT INTO installment (user_id, installment_plan_id, number, planned_amount, planned_date)
    SELECT $1, plan.id, parts.number, parts.amount, parts.planned_date
    FROM plan CROSS JOIN unnest($8::smallint[], $9::numeric[], $10::date[]) AS parts(number, amount, planned_date)
    RETURNING ${INSTALLMENT_COLUMNS}
  )
  SELECT inserted.id, inserted.installment_plan_id, plan.description, inserted.number, plan.installment_count,
    inserted.planned_amount, inserted.planned_date, inserted.status
  FROM inserted JOIN plan ON plan.id = inserted.installment_plan_id
  ORDER BY inserted.number`;
const LIST_PLANNED_BY_CARD_SQL = `SELECT i.id, i.installment_plan_id, p.description, i.number, p.installment_count,
    i.planned_amount, to_char(i.planned_date, 'YYYY-MM-DD') AS planned_date, i.status
  FROM installment i JOIN installment_plan p ON p.id = i.installment_plan_id AND p.user_id = i.user_id
  WHERE i.user_id = $1 AND p.card_id = $2 AND i.status = 'planned'
  ORDER BY i.planned_date, i.id`;
const SUM_UNCOVERED_DUE_SQL = `SELECT COALESCE(SUM(i.planned_amount), 0)::numeric(14,2) AS total
  FROM installment i
  JOIN installment_plan p ON p.id = i.installment_plan_id AND p.user_id = i.user_id
  LEFT JOIN card c ON c.id = p.card_id AND c.user_id = i.user_id
  WHERE i.user_id = $1 AND i.status = 'planned' AND i.planned_date <= $2::date
    AND (c.id IS NULL OR c.account_id IS NULL)`;
const FIND_INSTALLMENT_SQL = `SELECT i.id, i.installment_plan_id, p.description, i.number, p.installment_count,
    i.planned_amount, to_char(i.planned_date, 'YYYY-MM-DD') AS planned_date, i.status
  FROM installment i JOIN installment_plan p ON p.id = i.installment_plan_id AND p.user_id = i.user_id
  WHERE i.user_id = $1 AND i.id = $2`;
const SETTLE_SQL = `WITH settled AS (
    UPDATE installment SET status = 'paid', settlement_transaction_id = $3, actual_date = $4
    WHERE user_id = $1 AND id = $2 AND status = 'planned'
    RETURNING id, installment_plan_id, number, planned_amount, planned_date, status
  )
  SELECT settled.id, settled.installment_plan_id, p.description, settled.number, p.installment_count,
    settled.planned_amount, to_char(settled.planned_date, 'YYYY-MM-DD') AS planned_date, settled.status
  FROM settled JOIN installment_plan p ON p.id = settled.installment_plan_id AND p.user_id = $1`;
const LIST_BY_CARD_SQL = `SELECT i.id, i.installment_plan_id, p.description, i.number, p.installment_count,
    p.total_amount, i.planned_amount, to_char(i.planned_date, 'YYYY-MM-DD') AS planned_date,
    to_char(i.actual_date, 'YYYY-MM-DD') AS actual_date, i.status
  FROM installment i JOIN installment_plan p ON p.id = i.installment_plan_id
  WHERE i.user_id = $1 AND p.user_id = $1 AND p.card_id = $2
  ORDER BY p.created_at DESC, p.id, i.number`;
const FIND_BY_CLIENT_KEY_SQL = `SELECT i.id, i.installment_plan_id, p.description, i.number, p.installment_count,
    i.planned_amount, to_char(i.planned_date, 'YYYY-MM-DD') AS planned_date, i.status
  FROM installment i JOIN installment_plan p ON p.id = i.installment_plan_id
  WHERE i.user_id = $1 AND p.user_id = $1 AND p.client_key = $2
  ORDER BY i.number`;
const LIST_COMMITMENTS_SQL = `SELECT i.id, i.installment_plan_id, p.description, i.number, p.installment_count,
    i.planned_amount, to_char(i.planned_date, 'YYYY-MM-DD') AS planned_date, i.status
  FROM installment i JOIN installment_plan p ON p.id = i.installment_plan_id AND p.user_id = i.user_id
  WHERE i.user_id = $1 AND i.status <> 'paid' AND i.planned_date >= $2
    AND ($3::date IS NULL OR i.planned_date < $3::date)
  ORDER BY i.planned_date, i.id`;
