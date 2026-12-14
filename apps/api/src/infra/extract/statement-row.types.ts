import { z } from "zod";

// A parsed line must be a real calendar date (31/02 is rejected), a non-empty description and integer cents.
export const statementRowSchema = z.object({
  purchaseDate: z.iso.date(),
  description: z.string().trim().min(1),
  amountCents: z.int(),
});

export const statementRowsSchema = z.array(statementRowSchema);
