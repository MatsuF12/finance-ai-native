import { z } from "zod";
import { centsField, nullableField } from "@/domains/finance/types/field.types";

export const accountTypeSchema = z.enum(["checking_account", "savings_account", "digital_wallet", "salary_account"]);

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

export const updateAccountBodySchema = z
  .object({
    name: z.string().trim().min(1).optional(),
    institution: z.string().trim().min(1).nullish(),
    type: accountTypeSchema.optional(),
    anchor_balance: centsField().optional(),
    anchor_cutoff_date: z.iso.date().optional(),
  })
  .strict()
  .refine((body) => Object.keys(body).length > 0, { message: "at least one account field is required" })
  .refine((body) => (body.anchor_balance === undefined) === (body.anchor_cutoff_date === undefined), {
    message: "anchor_balance and anchor_cutoff_date must be sent together",
    path: ["anchor_cutoff_date"],
  })
  .transform((body) => ({
    name: body.name,
    institution: body.institution === undefined ? undefined : (body.institution ?? null),
    type: body.type,
    anchor:
      body.anchor_balance === undefined || body.anchor_cutoff_date === undefined
        ? undefined
        : { balanceCents: body.anchor_balance, cutoffDate: body.anchor_cutoff_date },
  }));

export type AccountPatch = z.output<typeof updateAccountBodySchema>;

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
