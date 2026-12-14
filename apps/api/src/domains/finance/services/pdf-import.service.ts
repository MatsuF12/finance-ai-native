import { classifyModality, sanitizeExtractedText } from "@/domains/ai";
import type { PdfImportRepository } from "@/domains/finance/ports/pdf-import-repository.port";
import { storeOriginalPdf } from "@/domains/finance/services/original-pdf.service";
import type { CategoryName } from "@/domains/finance/types/category.types";
import type { ImportStatus, NewPdfImportLine, PdfImport } from "@/domains/finance/types/pdf-import.types";
import { sha256Hex } from "@/domains/finance/utils/file-hash.util";
import { suggestCategory } from "@/domains/finance/utils/categorize.util";
import { isStatementBalanced } from "@/domains/finance/utils/statement-audit.util";
import type {
  ConfidenceLevel,
  ExtractError,
  ExtractedRow,
  ExtractedStatement,
  ExtractSource,
  ObjectStorage,
  Result,
} from "@/shared/types";

export interface PdfUpload {
  contentType: string;
  bytes: Uint8Array;
}

export type CreateImportError =
  "unsupported-modality" | "file-too-large" | "duplicate-import" | "storage-failed" | ExtractError;
export type ReviewError = "import-not-found" | "line-not-found" | "invalid-status";
export type CategoryError = "import-not-found" | "line-not-found" | "invalid-status";
export type CompleteError = "import-not-found" | "review-pending" | "invalid-status";

export interface PdfImportService {
  create(userId: string, upload: PdfUpload): Promise<Result<PdfImport, CreateImportError>>;
  getById(userId: string, id: string): Promise<Result<PdfImport, "import-not-found">>;
  markLineReviewed(userId: string, importId: string, lineId: string): Promise<Result<PdfImport, ReviewError>>;
  setLineCategory(
    userId: string,
    importId: string,
    lineId: string,
    category: CategoryName,
  ): Promise<Result<PdfImport, CategoryError>>;
  complete(userId: string, importId: string): Promise<Result<PdfImport, CompleteError>>;
}

interface PdfImportServiceDeps {
  importsFor: (userId: string) => PdfImportRepository;
  storage: ObjectStorage;
  extractSource: ExtractSource;
}

export function createPdfImportService({ importsFor, storage, extractSource }: PdfImportServiceDeps): PdfImportService {
  return {
    async create(userId, upload) {
      const modality = classifyModality(upload.contentType);
      if (!modality.ok || modality.value !== "pdf") return { ok: false, error: "unsupported-modality" };
      if (upload.bytes.byteLength > MAX_PDF_UPLOAD_BYTES) return { ok: false, error: "file-too-large" };

      const repo = importsFor(userId);
      const fileHash = sha256Hex(upload.bytes);
      if ((await repo.findByHash(fileHash)) !== null) return { ok: false, error: "duplicate-import" };

      // The original is stored before extraction, so the proof exists even if extraction fails (FS-15).
      let r2Key: string;
      try {
        r2Key = await storeOriginalPdf(storage, userId, upload.bytes);
      } catch {
        return { ok: false, error: "storage-failed" };
      }
      // shortcut: a lost race leaves one unreferenced object in storage, a cleanup job can remove it later
      const record = await repo.insert({ fileHash, r2Key });
      if (record === null) return { ok: false, error: "duplicate-import" };

      const extraction = await extractSource.extract(upload.bytes);
      if (!extraction.ok) {
        await repo.setStatus(record.id, "failed");
        return { ok: false, error: extraction.error };
      }
      await repo.storeExtraction(record.id, prepareExtraction(extraction.value));
      return { ok: true, value: await requireImport(repo, record.id) };
    },
    async getById(userId, id) {
      const current = await loadImport(importsFor(userId), id);
      if (current === null) return { ok: false, error: "import-not-found" };
      return { ok: true, value: current };
    },
    async markLineReviewed(userId, importId, lineId) {
      const repo = importsFor(userId);
      const current = await loadImport(repo, importId);
      if (current === null) return { ok: false, error: "import-not-found" };
      if (!current.lines.some((line) => line.id === lineId)) return { ok: false, error: "line-not-found" };
      if (current.status !== "under_review") return { ok: false, error: "invalid-status" };

      await repo.markLineReviewed(lineId);
      const lines = await repo.listLines(importId);
      const allFlagsReviewed = lines.every((line) => !line.flagged || line.reviewed);
      if (allFlagsReviewed && canMove(current.status, "audit_pending")) await repo.setStatus(importId, "audit_pending");
      return { ok: true, value: await requireImport(repo, importId) };
    },
    async setLineCategory(userId, importId, lineId, category) {
      const repo = importsFor(userId);
      const current = await loadImport(repo, importId);
      if (current === null) return { ok: false, error: "import-not-found" };
      const line = current.lines.find((candidate) => candidate.id === lineId);
      if (line === undefined) return { ok: false, error: "line-not-found" };
      if (current.status !== "under_review" && current.status !== "audit_pending") {
        return { ok: false, error: "invalid-status" };
      }

      // The user confirms every category (FS-17). The history row keeps the suggestion next to the final value.
      await repo.setLineCategory(lineId, category);
      await repo.appendCategoryHistory(lineId, { suggestedCategory: line.suggestedCategory, finalCategory: category });
      return { ok: true, value: await requireImport(repo, importId) };
    },
    async complete(userId, importId) {
      const repo = importsFor(userId);
      const current = await loadImport(repo, importId);
      if (current === null) return { ok: false, error: "import-not-found" };
      if (current.lines.some((line) => line.flagged && !line.reviewed)) return { ok: false, error: "review-pending" };
      if (!canMove(current.status, "confirmed")) return { ok: false, error: "invalid-status" };

      await repo.setStatus(importId, "confirmed");
      return { ok: true, value: await requireImport(repo, importId) };
    },
  };
}

// The audit (FS-38) flags every line when the sum differs from the total, or when the total is missing.
// A sanitizer flag (FS-32) also marks the line, so it cannot leave review unnoticed.
function prepareExtraction(statement: ExtractedStatement): {
  status: ImportStatus;
  statementTotalCents: number | null;
  lines: NewPdfImportLine[];
} {
  const balanced = isStatementBalanced(
    statement.rows.map((row) => row.amountCents),
    statement.statementTotalCents,
  );
  const lines = statement.rows.map((row, index) => toLine(row, index + 1, balanced, statement.confidenceLevel));
  const status = lines.some((line) => line.flagged) ? "under_review" : "audit_pending";
  return { status, statementTotalCents: statement.statementTotalCents, lines };
}

function toLine(
  row: ExtractedRow,
  linePosition: number,
  balanced: boolean,
  confidenceLevel: ConfidenceLevel,
): NewPdfImportLine {
  const sanitized = sanitizeExtractedText(row.description);
  return {
    linePosition,
    purchaseDate: row.purchaseDate,
    description: sanitized.text,
    amountCents: row.amountCents,
    flagged: !balanced || sanitized.flags.length > 0,
    suggestedCategory: suggestCategory(sanitized.text),
    confidenceLevel,
  };
}

async function loadImport(repo: PdfImportRepository, id: string): Promise<PdfImport | null> {
  const record = await repo.findById(id);
  if (record === null) return null;
  return { ...record, lines: await repo.listLines(id) };
}

async function requireImport(repo: PdfImportRepository, id: string): Promise<PdfImport> {
  const current = await loadImport(repo, id);
  if (current === null) throw new Error(`pdf_import ${id} disappeared after a write`);
  return current;
}

function canMove(from: ImportStatus, to: ImportStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

// Status transitions (orchestration.md, section 6). Confirmed and failed are final.
const TRANSITIONS: Record<ImportStatus, readonly ImportStatus[]> = {
  processing: ["audit_pending", "under_review", "failed"],
  under_review: ["audit_pending"],
  audit_pending: ["confirmed"],
  confirmed: [],
  failed: [],
};

// 10 MB. Checked before hashing, storage and extraction (FS-10).
export const MAX_PDF_UPLOAD_BYTES = 10 * 1024 * 1024;
