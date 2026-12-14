import type { CategoryName } from "@/domains/finance/types/category.types";
import type {
  ImportStatus,
  NewCategoryHistory,
  NewPdfImportLine,
  PdfImportLine,
  PdfImportRecord,
} from "@/domains/finance/types/pdf-import.types";

export interface PdfImportRepository {
  findByHash(fileHash: string): Promise<PdfImportRecord | null>;
  // Returns null when the hash is already taken by an unfinished or confirmed import (a concurrent upload won).
  insert(input: { fileHash: string; r2Key: string }): Promise<PdfImportRecord | null>;
  findById(id: string): Promise<PdfImportRecord | null>;
  setStatus(id: string, status: ImportStatus): Promise<void>;
  storeExtraction(
    id: string,
    extraction: { status: ImportStatus; statementTotalCents: number | null; lines: NewPdfImportLine[] },
  ): Promise<void>;
  listLines(importId: string): Promise<PdfImportLine[]>;
  markLineReviewed(lineId: string): Promise<void>;
  setLineCategory(lineId: string, category: CategoryName): Promise<void>;
  appendCategoryHistory(lineId: string, entry: NewCategoryHistory): Promise<void>;
}
