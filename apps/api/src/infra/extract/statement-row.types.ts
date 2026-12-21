import { z } from "zod";

export const statementRowSchema = z.object({
  purchaseDate: z.iso.date(),
  description: z.string().trim().min(1),
  amountCents: z.int(),
});

export const statementRowsSchema = z.array(statementRowSchema);
