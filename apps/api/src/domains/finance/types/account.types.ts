import { z } from "zod";
import { centsField, nullableField } from "@/domains/finance/types/field.types";

export const accountTypeSchema = z.enum(["checking_account", "savings_account", "digital_wallet", "salary_account"]);

// strict: a parent_id or any other unknown field is refused, so no hierarchy enters the MVP (FS-46, FS-50).
// The anchor is the balance the user types at creation, dated by its cutoff (FS-42, ADR-035).
export const createAccountBodySchema = z
  .object({
    name: z.string().trim().min(1),
    institution: z
      .string()
      .trim()
      .min(1)
      .nullish()
      .transform((value) => value ?? null),
    type: accountTypeSchema.nullish().transform((value) => value ?? DEFAULT_ACCOUNT_TYPE),
    anchor_balance: nullableField(centsField()),
    anchor_cutoff_date: nullableField(z.iso.date()),
  })
  .strict()
  .superRefine((body, ctx) => {
    if (body.anchor_balance !== null && body.anchor_balance !== 0 && body.anchor_cutoff_date === null) {
      ctx.addIssue({
        code: "custom",
        path: ["anchor_cutoff_date"],
        message: "anchor_cutoff_date is required with a non-zero anchor_balance",
      });
    }
  })
  .transform((body) => ({
    name: body.name,
    institution: body.institution,
    type: body.type,
    anchorBalanceCents: body.anchor_balance ?? 0,
    anchorCutoffDate: body.anchor_cutoff_date,
  }));

export const updateAccountBodySchema = z.object({ institution: z.string().trim().min(1).nullable() }).strict();

export const accountListQuerySchema = z.object({
  institution: z
    .string()
    .trim()
    .min(1)
    .nullish()
    .transform((value) => value ?? null),
});

export const accountIdParamSchema = z.object({ id: z.uuid() });

export const accountRowSchema = z
  .object({
    id: z.uuid(),
    name: z.string(),
    institution: z.string().nullable(),
    type: accountTypeSchema,
    anchor_balance: centsField(),
    anchor_cutoff_date: z.string().nullable(),
    actual_balance: centsField(),
    projected_balance: centsField(),
    projected_balance_at: z.date().nullable(),
    created_at: z.date(),
    updated_at: z.date(),
  })
  .transform((row) => ({
    id: row.id,
    name: row.name,
    institution: row.institution,
    type: row.type,
    anchorBalanceCents: row.anchor_balance,
    anchorCutoffDate: row.anchor_cutoff_date,
    actualBalanceCents: row.actual_balance,
    projectedBalanceCents: row.projected_balance,
    projectedBalanceAt: row.projected_balance_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));

export type NewAccount = z.output<typeof createAccountBodySchema>;
export type Account = z.output<typeof accountRowSchema>;

const DEFAULT_ACCOUNT_TYPE = "checking_account";
