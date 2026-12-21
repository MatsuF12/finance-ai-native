import { z } from "zod";
import { centsField } from "@/domains/finance/types/field.types";

export const cycleRowSchema = z
  .object({
    period_start: z.string(),
    purchases_total: centsField(),
    purchase_count: z.number().int(),
    paid_at: z.string().nullable(),
    paid_total: centsField().nullable(),
    imported_total: centsField().nullable(),
  })
  .transform((row) => ({
    periodStart: row.period_start,
    purchasesCents: row.purchases_total,
    purchaseCount: row.purchase_count,
    paidAt: row.paid_at,
    paidCents: row.paid_total,
    importedTotalCents: row.imported_total,
  }));

export type CycleRow = z.output<typeof cycleRowSchema>;

export type StatementStatus = "open" | "closed" | "paid";
export type StatementType = "calculated" | "imported";

export interface CardStatement {
  periodStart: string;
  closingDate: string;
  dueDate: string;
  status: StatementStatus;
  type: StatementType;
  purchasesCents: number;
  purchaseCount: number;
  importedTotalCents: number | null;
  differenceCents: number | null;
  paidAt: string | null;
  paidCents: number | null;
  payable: boolean;
}
