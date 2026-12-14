import { z } from "zod";
import { categoryNameSchema, type CategoryName } from "@/domains/finance/types/category.types";
import { centsField } from "@/domains/finance/types/field.types";
import type { ConfidenceLevel } from "@/shared/types";

export const importIdParamSchema = z.object({ id: z.uuid() });
export const importLineParamSchema = z.object({ id: z.uuid(), lineId: z.uuid() });
export const categoryBodySchema = z.object({ category: categoryNameSchema });
export const uploadFormSchema = z.object({ file: z.instanceof(File) });

export const importStatusSchema = z.enum(["processing", "audit_pending", "under_review", "confirmed", "failed"]);
export type ImportStatus = z.output<typeof importStatusSchema>;

export const pdfImportRowSchema = z
  .object({
    id: z.uuid(),
    status: importStatusSchema,
    statement_total: centsField().nullable(),
    created_at: z.date(),
  })
  .transform((row) => ({
    id: row.id,
    status: row.status,
    statementTotalCents: row.statement_total,
    createdAt: row.created_at,
  }));

export const pdfImportLineRowSchema = z
  .object({
    id: z.uuid(),
    line_position: z.number().int(),
    purchase_date: z.string(),
    description: z.string(),
    amount: centsField(),
    flagged: z.boolean(),
    reviewed: z.boolean(),
    suggested_category: categoryNameSchema.nullable(),
    category: categoryNameSchema.nullable(),
  })
  .transform((row) => ({
    id: row.id,
    linePosition: row.line_position,
    purchaseDate: row.purchase_date,
    description: row.description,
    amountCents: row.amount,
    flagged: row.flagged,
    reviewed: row.reviewed,
    suggestedCategory: row.suggested_category,
    category: row.category,
  }));

export type PdfImportRecord = z.output<typeof pdfImportRowSchema>;
export type PdfImportLine = z.output<typeof pdfImportLineRowSchema>;
export type PdfImport = PdfImportRecord & { lines: PdfImportLine[] };

export interface NewPdfImportLine {
  linePosition: number;
  purchaseDate: string;
  description: string;
  amountCents: number;
  flagged: boolean;
  suggestedCategory: CategoryName | null;
  confidenceLevel: ConfidenceLevel;
}

// One row per user confirmation (ADR-019). The suggestion stays on the line until then.
export interface NewCategoryHistory {
  suggestedCategory: CategoryName | null;
  finalCategory: CategoryName;
}
