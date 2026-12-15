import { z } from "zod";
import { categoryNameSchema, type CategoryName } from "@/domains/finance/types/category.types";
import { centsField } from "@/domains/finance/types/field.types";
import type { ConfidenceLevel } from "@/shared/types";

export const importIdParamSchema = z.object({ id: z.uuid() });
export const importLineParamSchema = z.object({ id: z.uuid(), lineId: z.uuid() });
export const categoryBodySchema = z.object({ category: categoryNameSchema });
// A file goes to the account it is dropped on (FS-48).
export const uploadFormSchema = z.object({ file: z.instanceof(File), account_id: z.uuid() });

export const MAX_FILENAME_LENGTH = 255;
// Keeps the name the user chose, without folders: a path in the name is reduced to its last part.
export const originalFilenameSchema = z
  .string()
  .transform((name) => (name.split(/[\\/]/).at(-1) ?? "").trim().slice(0, MAX_FILENAME_LENGTH))
  .pipe(z.string().min(1));

// Extraction runs only for the imports of one batch confirmation (FS-48).
export const batchConfirmBodySchema = z.object({ import_ids: z.array(z.uuid()).min(1) });
// The user confirms the counterpart by naming one of their own accounts (decision 2026-12-14 15:05).
export const counterpartBodySchema = z.object({ counterpart_account_id: z.uuid() });

export const importStatusSchema = z.enum([
  "processing",
  "staged",
  "audit_pending",
  "under_review",
  "confirmed",
  "failed",
]);
export type ImportStatus = z.output<typeof importStatusSchema>;

export const pdfImportRowSchema = z
  .object({
    id: z.uuid(),
    account_id: z.uuid().nullable(),
    status: importStatusSchema,
    statement_total: centsField().nullable(),
    r2_key: z.string(),
    original_filename: z.string().nullable(),
    byte_size: z.number().int().nullable(),
    content_type: z.string().nullable(),
    created_at: z.date(),
  })
  .transform((row) => ({
    id: row.id,
    accountId: row.account_id,
    status: row.status,
    statementTotalCents: row.statement_total,
    r2Key: row.r2_key,
    originalFilename: row.original_filename,
    byteSize: row.byte_size,
    contentType: row.content_type,
    createdAt: row.created_at,
  }));

export const counterpartStatusSchema = z.enum(["suggested", "confirmed", "none"]);
export type CounterpartStatus = z.output<typeof counterpartStatusSchema>;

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
    counterpart_account_id: z.uuid().nullable(),
    counterpart_name: z.string().nullable(),
    counterpart_status: counterpartStatusSchema,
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
    counterpartAccountId: row.counterpart_account_id,
    counterpartName: row.counterpart_name,
    counterpartStatus: row.counterpart_status,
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
  counterpartAccountId: string | null;
  counterpartStatus: CounterpartStatus;
}

// One row per user confirmation (ADR-019). The suggestion stays on the line until then.
export interface NewCategoryHistory {
  suggestedCategory: CategoryName | null;
  finalCategory: CategoryName;
}
