import { z } from "zod";
import { parseDecimalToCents } from "@/domains/finance/utils/money.util";

export function nullableField<T extends z.ZodType>(schema: T) {
  return schema.nullish().transform((value) => value ?? null);
}

export function centsField() {
  return z.string().transform(toCents);
}

export function competenceMonthField() {
  return z.iso.date().refine((date) => date.endsWith("-01"), {
    message: "competence_month must be the first day of the month",
  });
}

export function toCents(value: string, ctx: z.RefinementCtx): number {
  const result = parseDecimalToCents(value);
  if (!result.ok) {
    ctx.addIssue({ code: "custom", message: "invalid numeric(14,2) value" });
    return z.NEVER;
  }
  return result.value;
}
