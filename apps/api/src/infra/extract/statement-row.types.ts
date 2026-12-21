import { z } from "zod";
import type { ExtractedRow } from "@/shared/types";

export const statementRowSchema = z.object({
  purchaseDate: z.iso.date(),
  description: z.string().trim().min(1),
  amountCents: z.int(),
});

export const statementRowsSchema = z.array(statementRowSchema);

export interface ParsedStatement {
  rows: ExtractedRow[];
  unrecognizedLines: number;
}
