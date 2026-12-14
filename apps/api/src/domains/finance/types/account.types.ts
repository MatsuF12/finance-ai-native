import { z } from "zod";
import { toCents } from "@/domains/finance/types/field.types";

export const createAccountBodySchema = z.object({
  name: z.string().trim().min(1),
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
    actual_balance: z.string().transform(toCents),
    projected_balance: z.string().transform(toCents),
    projected_balance_at: z.date().nullable(),
    created_at: z.date(),
    updated_at: z.date(),
  })
  .transform((row) => ({
    id: row.id,
    name: row.name,
    institution: row.institution,
    actualBalanceCents: row.actual_balance,
    projectedBalanceCents: row.projected_balance,
    projectedBalanceAt: row.projected_balance_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));

export type NewAccount = z.output<typeof createAccountBodySchema>;
export type Account = z.output<typeof accountRowSchema>;
