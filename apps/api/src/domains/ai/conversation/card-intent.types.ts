import { z } from "zod";

const dayOfMonthSchema = z.number().int().min(1).max(31);
const cardNameSchema = z.string().trim().min(1).max(50);
const issuerSchema = z.string().trim().min(1).max(50);

export const cardIntentSchema = z.strictObject({
  name: cardNameSchema,
  issuer: issuerSchema,
  closingDay: dayOfMonthSchema,
  dueDay: dayOfMonthSchema,
  limitCents: z.number().int().positive().optional(),
  accountId: z.uuid().optional(),
});

export const cardDraftSchema = cardIntentSchema.partial();

export type CardIntent = z.infer<typeof cardIntentSchema>;
export type CardDraft = z.infer<typeof cardDraftSchema>;
