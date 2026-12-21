import { z } from "zod";
import { centsField } from "@/domains/finance/types/field.types";

export const MAX_CARRYOVER_MONTHS = 12;
const DEFAULT_CARRYOVER_MONTHS = 3;

const dayOfMonthSchema = z.number().int().min(1).max(31);
const reserveModeSchema = z.enum(["automatic", "confirmation"]);

export const budgetPeriodBodySchema = z
  .object({ start_day: dayOfMonthSchema })
  .transform((body) => ({ startDay: body.start_day }));

export const BUDGET_CATEGORY_NAME_MAX_LENGTH = 40;

export const budgetCategoryNameSchema = z.string().trim().min(1).max(BUDGET_CATEGORY_NAME_MAX_LENGTH);

export const categoryBudgetParamSchema = z.object({ category: budgetCategoryNameSchema });

export const createBudgetCategoryBodySchema = z.object({ name: budgetCategoryNameSchema });

export const budgetCategoryRowSchema = z.object({ name: z.string() });

export const categoryBudgetBodySchema = z
  .object({
    limit: centsField().refine((cents) => cents >= 0, { message: "limit must not be negative" }),
    carryover_window_months: z.number().int().min(1).max(MAX_CARRYOVER_MONTHS).default(DEFAULT_CARRYOVER_MONTHS),
    reserve_mode: reserveModeSchema.default("confirmation"),
  })
  .transform((body) => ({
    limitCents: body.limit,
    carryoverWindowMonths: body.carryover_window_months,
    reserveMode: body.reserve_mode,
  }));

export const categoryBudgetRowSchema = z
  .object({
    id: z.uuid(),
    category: z.string(),
    limit_amount: centsField(),
    carryover_window_months: z.number().int(),
    reserve_mode: reserveModeSchema,
    start_month: z.string(),
  })
  .transform((row) => ({
    id: row.id,
    category: row.category,
    limitCents: row.limit_amount,
    carryoverWindowMonths: row.carryover_window_months,
    reserveMode: row.reserve_mode,
    startMonth: row.start_month,
  }));

export const budgetSettingsRowSchema = z
  .object({
    period_start_day: z.number().int(),
    reserve_balance: centsField(),
  })
  .transform((row) => ({
    startDay: row.period_start_day,
    reserveBalanceCents: row.reserve_balance,
  }));

export type PeriodInput = z.output<typeof budgetPeriodBodySchema>;
export type NewCategoryBudget = z.output<typeof categoryBudgetBodySchema>;
export type NewBudgetCategory = z.output<typeof createBudgetCategoryBodySchema>;
export type BudgetCategoryRow = z.output<typeof budgetCategoryRowSchema>;
export type CategoryBudget = z.output<typeof categoryBudgetRowSchema>;
export type BudgetSettings = z.output<typeof budgetSettingsRowSchema>;

export const BUDGET_DEFAULTS = { startDay: 1, reserveBalanceCents: 0 } as const;

export const reserveMovementRowSchema = z
  .object({
    id: z.uuid(),
    type: z.enum(["surplus_inflow", "overspend_outflow"]),
    period_month: z.string(),
    category: z.string(),
    amount: centsField(),
  })
  .transform((row) => ({
    id: row.id,
    type: row.type,
    periodMonth: row.period_month,
    category: row.category,
    amountCents: row.amount,
  }));

export type ReserveMovement = z.output<typeof reserveMovementRowSchema>;
