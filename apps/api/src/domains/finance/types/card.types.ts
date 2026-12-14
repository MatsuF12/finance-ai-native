import { z } from "zod";
import { centsField, nullableField } from "@/domains/finance/types/field.types";

const dayOfMonthSchema = z.number().int().min(1).max(31);

export const createCardBodySchema = z
  .object({
    name: z.string().trim().min(1).max(50),
    issuer: nullableField(z.string().trim().min(1)),
    brand: nullableField(z.string().trim().min(1)),
    closing_day: dayOfMonthSchema,
    due_day: dayOfMonthSchema,
    payment_day: nullableField(dayOfMonthSchema),
    actual_limit: nullableField(centsField()),
    configured_limit: nullableField(centsField()),
    account_id: nullableField(z.uuid()),
  })
  .transform((body) => ({
    name: body.name,
    issuer: body.issuer,
    brand: body.brand,
    closingDay: body.closing_day,
    dueDay: body.due_day,
    paymentDay: body.payment_day,
    actualLimitCents: body.actual_limit,
    configuredLimitCents: body.configured_limit,
    accountId: body.account_id,
  }));

export const cardIdParamSchema = z.object({ id: z.uuid() });

export const cardRowSchema = z
  .object({
    id: z.uuid(),
    name: z.string(),
    issuer: z.string().nullable(),
    brand: z.string().nullable(),
    account_id: z.uuid().nullable(),
    closing_day: z.number().int(),
    due_day: z.number().int(),
    payment_day: z.number().int().nullable(),
    actual_limit: centsField().nullable(),
    configured_limit: centsField().nullable(),
    created_at: z.date(),
    updated_at: z.date(),
  })
  .transform((row) => ({
    id: row.id,
    name: row.name,
    issuer: row.issuer,
    brand: row.brand,
    accountId: row.account_id,
    closingDay: row.closing_day,
    dueDay: row.due_day,
    paymentDay: row.payment_day,
    actualLimitCents: row.actual_limit,
    configuredLimitCents: row.configured_limit,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));

export type NewCard = z.output<typeof createCardBodySchema>;
export type Card = z.output<typeof cardRowSchema>;
