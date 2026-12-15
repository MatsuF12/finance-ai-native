import { z } from "zod";
import type { Db } from "@/infra/db";
import type { SummaryRepository } from "@/domains/finance/ports/summary-repository.port";
import {
  summaryRowSchema,
  type FinancialSummary,
  type NewFinancialSummary,
} from "@/domains/finance/types/summary.types";
import { formatCentsToDecimal } from "@/domains/finance/utils/money.util";

export function createSummaryRepository(db: Db, userId: string): SummaryRepository {
  return {
    async insertForDay(input: NewFinancialSummary) {
      await db.query(INSERT_SQL, [
        userId,
        input.summaryDate,
        input.competenceMonth,
        formatCentsToDecimal(input.spendLeftCents),
        formatCentsToDecimal(input.monthTotalCents),
        formatCentsToDecimal(input.commitmentsCents),
        formatCentsToDecimal(input.reserveBalanceCents),
      ]);
    },
    async list(): Promise<FinancialSummary[]> {
      return z.array(summaryRowSchema).parse(await db.query(LIST_SQL, [userId]));
    },
  };
}

// The daily cron reaches every user, so it needs the user ids without a tenant filter.
export async function listSummaryOwnerIds(db: Db): Promise<string[]> {
  const rows = z.array(z.object({ id: z.uuid() })).parse(await db.query(OWNER_IDS_SQL));
  return rows.map((row) => row.id);
}

const COLUMNS = `id, to_char(summary_date, 'YYYY-MM-DD') AS summary_date, to_char(competence_month, 'YYYY-MM-DD') AS competence_month, spend_left, month_total, commitments_total, reserve_balance, created_at`;
const INSERT_SQL = `INSERT INTO financial_summary (user_id, summary_date, competence_month, spend_left, month_total, commitments_total, reserve_balance)
  VALUES ($1, $2, $3, $4, $5, $6, $7)
  ON CONFLICT (user_id, summary_date) DO NOTHING`;
const LIST_SQL = `SELECT ${COLUMNS} FROM financial_summary WHERE user_id = $1 ORDER BY summary_date DESC, id`;
const OWNER_IDS_SQL = `SELECT id FROM "user"`;
