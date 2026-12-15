import { z } from "zod";
import { centsField } from "@/domains/finance/types/field.types";

export const summaryRowSchema = z
  .object({
    id: z.uuid(),
    summary_date: z.string(),
    competence_month: z.string(),
    spend_left: centsField(),
    month_total: centsField(),
    commitments_total: centsField(),
    reserve_balance: centsField(),
    created_at: z.date(),
  })
  .transform((row) => ({
    id: row.id,
    summaryDate: row.summary_date,
    competenceMonth: row.competence_month,
    spendLeftCents: row.spend_left,
    monthTotalCents: row.month_total,
    commitmentsCents: row.commitments_total,
    reserveBalanceCents: row.reserve_balance,
    createdAt: row.created_at,
  }));

export type FinancialSummary = z.output<typeof summaryRowSchema>;
export type NewFinancialSummary = Omit<FinancialSummary, "id" | "createdAt">;
