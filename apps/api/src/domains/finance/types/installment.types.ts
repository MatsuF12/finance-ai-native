import { z } from "zod";
import { centsField, competenceMonthField, nullableField } from "@/domains/finance/types/field.types";

const MAX_INSTALLMENT_COUNT = 120;

export const installmentPlanBodySchema = z
  .object({
    description: z.string().trim().min(1).max(100),
    card_id: nullableField(z.uuid()),
    total_amount: centsField().refine((cents) => cents < 0, { message: "total_amount must be an expense (negative)" }),
    installment_count: z.number().int().min(1).max(MAX_INSTALLMENT_COUNT),
    first_planned_date: z.iso.date(),
    kind: z.enum(["installment", "recurring"]).default("installment"),
    client_key: nullableField(z.uuid()),
  })
  .transform((body) => ({
    description: body.description,
    cardId: body.card_id,
    totalCents: body.total_amount,
    installmentCount: body.installment_count,
    firstPlannedDate: body.first_planned_date,
    kind: body.kind,
    clientKey: body.client_key,
  }));

export const commitmentsQuerySchema = z.object({
  competence_month: competenceMonthField(),
  horizon: z.enum(["month", "3m", "all"]).default("month"),
});

export const installmentRowSchema = z
  .object({
    id: z.uuid(),
    installment_plan_id: z.uuid(),
    description: z.string(),
    number: z.number().int(),
    installment_count: z.number().int(),
    planned_amount: centsField(),
    planned_date: z.string(),
    status: z.enum(["planned", "paid", "orphan"]),
  })
  .transform((row) => ({
    id: row.id,
    planId: row.installment_plan_id,
    description: row.description,
    number: row.number,
    count: row.installment_count,
    amountCents: row.planned_amount,
    plannedDate: row.planned_date,
    status: row.status,
  }));

export const cardInstallmentRowSchema = z
  .object({
    id: z.uuid(),
    installment_plan_id: z.uuid(),
    description: z.string(),
    number: z.number().int(),
    installment_count: z.number().int(),
    total_amount: centsField(),
    planned_amount: centsField(),
    planned_date: z.string(),
    actual_date: z.string().nullable(),
    status: z.enum(["planned", "paid", "orphan"]),
  })
  .transform((row) => ({
    id: row.id,
    planId: row.installment_plan_id,
    description: row.description,
    number: row.number,
    count: row.installment_count,
    totalCents: row.total_amount,
    amountCents: row.planned_amount,
    plannedDate: row.planned_date,
    actualDate: row.actual_date,
    status: row.status,
  }));

export type NewInstallmentPlan = z.output<typeof installmentPlanBodySchema>;
export type CommitmentsHorizon = z.output<typeof commitmentsQuerySchema>["horizon"];
export type Installment = z.output<typeof installmentRowSchema>;
export type CardInstallmentRow = z.output<typeof cardInstallmentRowSchema>;

export interface InstallmentPlanGroup {
  planId: string;
  description: string;
  count: number;
  totalCents: number;
  paidCount: number;
  remainingCents: number;
  nextDueDate: string | null;
  installments: CardInstallmentRow[];
}
