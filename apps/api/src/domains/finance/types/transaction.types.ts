import { z } from "zod";
import { categoryNameSchema } from "@/domains/finance/types/category.types";
import { centsField, competenceMonthField, nullableField } from "@/domains/finance/types/field.types";

const transactionTypeSchema = z.enum(["normal", "correction", "statement_payment", "transfer"]);

export const createTransactionBodySchema = z
  .object({
    type: z.enum(["normal", "correction"]),
    direction: z
      .enum(["expense", "income"])
      .nullish()
      .transform((value) => value ?? null),
    description: z.string().trim().min(1),
    merchant: nullableField(z.string().trim().min(1)),
    amount: centsField(),
    purchase_date: z.iso.date(),
    competence_month: competenceMonthField(),
    statement_period: nullableField(z.iso.date()),
    card_id: nullableField(z.uuid()),
    account_id: nullableField(z.uuid()),
    category: nullableField(categoryNameSchema),
    installment_id: nullableField(z.uuid()),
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
    if (body.type === "normal" && body.direction === null) {
      ctx.addIssue({ code: "custom", path: ["direction"], message: "direction is required for a normal transaction" });
    }
    if (body.type === "correction" && body.amount === 0) {
      ctx.addIssue({ code: "custom", path: ["amount"], message: "a correction must not be zero" });
    }
    if (body.type === "normal" && body.amount <= 0) {
      ctx.addIssue({ code: "custom", path: ["amount"], message: "amount must be positive: direction sets the sign" });
    }
    if (body.installment_id !== null && body.type !== "normal") {
      ctx.addIssue({
        code: "custom",
        path: ["installment_id"],
        message: "only a normal transaction settles an installment",
      });
    }
  })
  .transform((body) => ({
    type: body.type,
    description: body.description,
    merchant: body.merchant ?? UNKNOWN_MERCHANT,
    amountCents: signedAmount(body),
    purchaseDate: body.purchase_date,
    competenceMonth: body.competence_month,
    statementPeriod: body.statement_period,
    cardId: body.card_id,
    accountId: body.account_id,
    category: body.category,
    installmentId: body.installment_id,
    tags: body.tags,
  }));

export const transactionIdParamSchema = z.object({ id: z.uuid() });

export const transactionListQuerySchema = z.object({ competence_month: competenceMonthField() });

export const movementRowSchema = z
  .object({
    id: z.uuid(),
    type: transactionTypeSchema,
    purchase_date: z.string(),
    description: z.string(),
    amount: centsField(),
    category: categoryNameSchema.nullable(),
    transfer_id: z.uuid().nullable(),
    transfer_type: z.enum(["internal", "external"]).nullable(),
    transfer_status: z.enum(["pending", "matched", "confirmed"]).nullable(),
    classification_origin: z.enum(["inferred", "manual", "pending"]).nullable(),
    counterpart_account_id: z.uuid().nullable(),
    counterpart_account_name: z.string().nullable(),
  })
  .transform((row) => ({
    id: row.id,
    type: row.type,
    purchaseDate: row.purchase_date,
    description: row.description,
    amountCents: row.amount,
    category: row.category,
    transfer:
      row.transfer_id === null || row.transfer_status === null
        ? null
        : {
            id: row.transfer_id,
            type: row.transfer_type,
            status: row.transfer_status,
            classificationOrigin: row.classification_origin ?? "pending",
            counterpartAccountId: row.counterpart_account_id,
            counterpartAccountName: row.counterpart_account_name,
          },
  }));

export type AccountMovement = z.output<typeof movementRowSchema>;

export const transactionRowSchema = z
  .object({
    id: z.uuid(),
    type: transactionTypeSchema,
    origin: z.enum(["MANUAL", "PDF"]),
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
    category: categoryNameSchema.nullable(),
    tags: z.array(z.string()),
    counts_as_spend: z.boolean(),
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
    category: row.category,
    tags: row.tags,
    countsAsSpend: row.counts_as_spend,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));

export const categoryDayTotalRowSchema = z
  .object({
    category: categoryNameSchema,
    purchase_date: z.string(),
    total: centsField(),
  })
  .transform((row) => ({
    category: row.category,
    purchaseDate: row.purchase_date,
    totalCents: row.total,
  }));

export type NewTransaction = z.output<typeof createTransactionBodySchema>;
export type TransactionType = z.output<typeof transactionTypeSchema>;
export type Transaction = z.output<typeof transactionRowSchema>;
export type CategoryDayTotal = z.output<typeof categoryDayTotalRowSchema>;

export interface StatementPaymentInput extends Omit<NewTransaction, "type" | "direction" | "installmentId"> {
  type: "statement_payment";
}

export interface TransferLegInput extends Omit<NewTransaction, "type" | "direction" | "installmentId"> {
  type: "transfer";
}

function signedAmount(body: { type: "normal" | "correction"; direction: "expense" | "income" | null; amount: number }) {
  if (body.type === "correction") return body.amount;
  return body.direction === "expense" ? -body.amount : body.amount;
}

export const UNKNOWN_MERCHANT = "Não identificado";
