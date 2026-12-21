import type { CategoryName } from "@/domains/finance/types/category.types";
import type {
  ConfirmationStatus,
  ImportConfirmation,
  ImportStatus,
  NewCategoryHistory,
  NewPdfImportLine,
  PdfImportLine,
  PdfImportRecord,
  StatementPeriod,
} from "@/domains/finance/types/pdf-import.types";

export interface PdfImportRepository {
  findByHash(fileHash: string): Promise<PdfImportRecord | null>;
  insert(input: {
    fileHash: string;
    r2Key: string;
    accountId: string | null;
    cardId: string | null;
    cycleStart: string | null;
    status: "staged" | "conflict";
    originalFilename: string | null;
    byteSize: number;
    contentType: string;
  }): Promise<PdfImportRecord | null>;
  findById(id: string): Promise<PdfImportRecord | null>;
  findActiveIds(ids: string[]): Promise<string[]>;
  listRecords(includeHidden: boolean): Promise<PdfImportRecord[]>;
  hide(id: string): Promise<boolean>;
  deleteConfirmations(importId: string): Promise<void>;
  deleteCategoryHistory(importId: string): Promise<void>;
  deleteLines(importId: string): Promise<void>;
  deleteRecord(id: string): Promise<void>;
  findLatestConfirmed(): Promise<PdfImportRecord | null>;
  setStatus(id: string, status: ImportStatus): Promise<void>;
  setFailure(id: string, code: string, message: string): Promise<void>;
  moveStatus(id: string, from: readonly ImportStatus[], to: ImportStatus): Promise<boolean>;
  claimConfirmation(id: string): Promise<boolean>;
  storeExtraction(
    id: string,
    extraction: {
      status: ImportStatus;
      statementTotalCents: number | null;
      period: StatementPeriod | null;
      lines: NewPdfImportLine[];
    },
  ): Promise<void>;
  findPeriodRivals(accountId: string, period: StatementPeriod, exceptId: string | null): Promise<PdfImportRecord[]>;
  findCycleRivals(cardId: string, cycleStart: string, exceptId: string | null): Promise<PdfImportRecord[]>;
  lockScope(lockKey: string): Promise<void>;
  insertConfirmation(idempotencyKey: string, importId: string): Promise<boolean>;
  findConfirmation(idempotencyKey: string): Promise<ImportConfirmation | null>;
  setConfirmationStatus(idempotencyKey: string, status: ConfirmationStatus): Promise<void>;
  listLines(importId: string): Promise<PdfImportLine[]>;
  markLineReviewed(lineId: string): Promise<void>;
  flagLineForReview(lineId: string): Promise<void>;
  setLineCategory(lineId: string, category: CategoryName): Promise<void>;
  confirmCounterpart(lineId: string, accountId: string): Promise<void>;
  appendCategoryHistory(lineId: string, entry: NewCategoryHistory): Promise<void>;
}
