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
  insert(input: {
    fileHash: string;
    r2Key: string;
    accountId: string | null;
    originalFilename: string | null;
    byteSize: number;
    contentType: string;
  }): Promise<PdfImportRecord | null>;
  findById(id: string): Promise<PdfImportRecord | null>;
  // The user's imports, newest first. Lines are not loaded here.
  listRecords(): Promise<PdfImportRecord[]>;
  findLatestConfirmed(): Promise<PdfImportRecord | null>;
  setStatus(id: string, status: ImportStatus): Promise<void>;
  // Sets confirmed only while the import awaits its save (audit_pending or under_review). False means another completion got there first.
  claimConfirmation(id: string): Promise<boolean>;
  storeExtraction(
    id: string,
    extraction: { status: ImportStatus; statementTotalCents: number | null; lines: NewPdfImportLine[] },
  ): Promise<void>;
  listLines(importId: string): Promise<PdfImportLine[]>;
  markLineReviewed(lineId: string): Promise<void>;
  // Flags a line again and clears its review, so the user must look at it once more.
  flagLineForReview(lineId: string): Promise<void>;
  setLineCategory(lineId: string, category: CategoryName): Promise<void>;
  // Stores the counterpart the user chose. Posting happens at the save, not here (FS-27).
  confirmCounterpart(lineId: string, accountId: string): Promise<void>;
  appendCategoryHistory(lineId: string, entry: NewCategoryHistory): Promise<void>;
}
