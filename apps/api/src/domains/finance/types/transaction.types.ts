import { z } from "zod";
import { centsField, competenceMonthField, nullableField } from "@/domains/finance/types/field.types";

export const createCorrectionBodySchema = z
  .object({
    type: z.literal("correction"),
    description: z.string().trim().min(1),
    merchant: nullableField(z.string().trim().min(1)),
    amount: centsField(),
    purchase_date: z.iso.date(),
    competence_month: competenceMonthField(),
    // shortcut: the client sends statement_period; compute it from closing_day when the card cycle lands (P4, FS-29)
    statement_period: nullableField(z.iso.date()),
    card_id: nullableField(z.uuid()),
    account_id: nullableField(z.uuid()),
    tags: z.array(z.string().trim().min(1)).default([]),
  })
  .superRefine((body, ctx) => {
    if (body.card_id === null && body.account_id === null) {
      ctx.addIssue({ code: "custom", path: ["account_id"], message: "account_id is required without card_id" });
    }
    if (body.card_id !== null && body.account_id !== null) {
      ctx.addIssue({ code: "custom", path: ["account_id"], message: "account_id must be null when card_id is set" });
    }
    if (body.card_id !== null && body.statement_period === null) {
      ctx.addIssue({
        code: "custom",
        path: ["statement_period"],
        message: "statement_period is required with card_id",
      });
    }
  })
  .transform((body) => ({
    description: body.description,
    merchant: body.merchant ?? UNKNOWN_MERCHANT,
    amountCents: body.amount,
    purchaseDate: body.purchase_date,
    competenceMonth: body.competence_month,
    statementPeriod: body.statement_period,
    cardId: body.card_id,
    accountId: body.account_id,
    tags: body.tags,
  }));

export const transactionIdParamSchema = z.object({ id: z.uuid() });

export const transactionListQuerySchema = z.object({ competence_month: competenceMonthField() });

export const transactionRowSchema = z
  .object({
    id: z.uuid(),
    type: z.literal("correction"),
    origin: z.literal("MANUAL"),
    confidence_level: z.enum(["high", "reduced", "undefined"]),
    account_id: z.uuid().nullable(),
    card_id: z.uuid().nullable(),
    purchase_date: z.string(),
    competence_month: z.string(),
    statement_period: z.string().nullable(),
    amount: centsField(),
    description: z.string(),
    merchant: z.string(),
    location: z.string().nullable(),
    tags: z.array(z.string()),
    created_at: z.date(),
    updated_at: z.date(),
  })
  .transform((row) => ({
    id: row.id,
    type: row.type,
    origin: row.origin,
    confidenceLevel: row.confidence_level,
    accountId: row.account_id,
    cardId: row.card_id,
    purchaseDate: row.purchase_date,
    competenceMonth: row.competence_month,
    statementPeriod: row.statement_period,
    amountCents: row.amount,
    description: row.description,
    merchant: row.merchant,
    location: row.location,
    tags: row.tags,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));

export type NewCorrection = z.output<typeof createCorrectionBodySchema>;
export type Transaction = z.output<typeof transactionRowSchema>;

const UNKNOWN_MERCHANT = "Não identificado";
