import { z } from "zod";
import type { Db } from "@/infra/db";
import type { InstallmentRepository } from "@/domains/finance/ports/installment-repository.port";
import { installmentRowSchema, type Installment } from "@/domains/finance/types/installment.types";
import { formatCentsToDecimal } from "@/domains/finance/utils/money.util";
import type { CommitmentWindow } from "@/domains/finance/utils/installment-plan.util";

export function createInstallmentRepository(db: Db, userId: string): InstallmentRepository {
  return {
    // One statement, so a plan never exists without its installments.
    async insertPlan(plan, drafts) {
      return parseInstallments(
        await db.query(INSERT_PLAN_SQL, [
          userId,
          plan.cardId,
          plan.description,
          formatCentsToDecimal(plan.totalCents),
          plan.installmentCount,
          drafts.map((draft) => draft.number),
          drafts.map((draft) => formatCentsToDecimal(draft.amountCents)),
          drafts.map((draft) => draft.plannedDate),
        ]),
      );
    },
    async listCommitments(window: CommitmentWindow) {
      return parseInstallments(await db.query(LIST_COMMITMENTS_SQL, [userId, window.from, window.until]));
    },
    async listPlannedByCard(cardId) {
      return parseInstallments(await db.query(LIST_PLANNED_BY_CARD_SQL, [userId, cardId]));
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
    INSERT INTO installment_plan (user_id, card_id, description, total_amount, installment_count)
    VALUES ($1, $2, $3, $4, $5)
    RETURNING id, description, installment_count
  ), inserted AS (
    INSERT INTO installment (user_id, installment_plan_id, number, planned_amount, planned_date)
    SELECT $1, plan.id, parts.number, parts.amount, parts.planned_date
    FROM plan CROSS JOIN unnest($6::smallint[], $7::numeric[], $8::date[]) AS parts(number, amount, planned_date)
    RETURNING ${INSTALLMENT_COLUMNS}
  )
  SELECT inserted.id, inserted.installment_plan_id, plan.description, inserted.number, plan.installment_count,
    inserted.planned_amount, inserted.planned_date, inserted.status
  FROM inserted JOIN plan ON plan.id = inserted.installment_plan_id
  ORDER BY inserted.number`;
const LIST_PLANNED_BY_CARD_SQL = `SELECT i.id, i.installment_plan_id, p.description, i.number, p.installment_count,
    i.planned_amount, to_char(i.planned_date, 'YYYY-MM-DD') AS planned_date, i.status
  FROM installment i JOIN installment_plan p ON p.id = i.installment_plan_id
  WHERE i.user_id = $1 AND p.card_id = $2 AND i.status = 'planned'
  ORDER BY i.planned_date, i.id`;
const FIND_INSTALLMENT_SQL = `SELECT i.id, i.installment_plan_id, p.description, i.number, p.installment_count,
    i.planned_amount, to_char(i.planned_date, 'YYYY-MM-DD') AS planned_date, i.status
  FROM installment i JOIN installment_plan p ON p.id = i.installment_plan_id
  WHERE i.user_id = $1 AND i.id = $2`;
// Settling is one statement: the row turns paid only while it is still planned.
const SETTLE_SQL = `WITH settled AS (
    UPDATE installment SET status = 'paid', settlement_transaction_id = $3, actual_date = $4
    WHERE user_id = $1 AND id = $2 AND status = 'planned'
    RETURNING id, installment_plan_id, number, planned_amount, planned_date, status
  )
  SELECT settled.id, settled.installment_plan_id, p.description, settled.number, p.installment_count,
    settled.planned_amount, to_char(settled.planned_date, 'YYYY-MM-DD') AS planned_date, settled.status
  FROM settled JOIN installment_plan p ON p.id = settled.installment_plan_id`;
// Paid rows are excluded. Orphans stay in the list until the user confirms them (FS-39).
const LIST_COMMITMENTS_SQL = `SELECT i.id, i.installment_plan_id, p.description, i.number, p.installment_count,
    i.planned_amount, to_char(i.planned_date, 'YYYY-MM-DD') AS planned_date, i.status
  FROM installment i JOIN installment_plan p ON p.id = i.installment_plan_id
  WHERE i.user_id = $1 AND i.status <> 'paid' AND i.planned_date >= $2
    AND ($3::date IS NULL OR i.planned_date < $3::date)
  ORDER BY i.planned_date, i.id`;
