import { classifyModality, sanitizeExtractedText } from "@/domains/ai";
import type { AccountRepository } from "@/domains/finance/ports/account-repository.port";
import type { PdfImportRepository } from "@/domains/finance/ports/pdf-import-repository.port";
import type { RunInTransaction, TransactionalRepositories } from "@/domains/finance/ports/unit-of-work.port";
import { storeOriginalPdf } from "@/domains/finance/services/original-pdf.service";
import type { ProjectionService } from "@/domains/finance/services/projection.service";
import { recordImportedTransaction } from "@/domains/finance/services/transaction.service";
import { buildTransferLeg, recordTransferLeg } from "@/domains/finance/services/transfer.service";
import type { Account } from "@/domains/finance/types/account.types";
import type { CategoryName } from "@/domains/finance/types/category.types";
import type {
  ImportStatus,
  NewPdfImportLine,
  PdfImport,
  PdfImportLine,
  PdfImportRecord,
} from "@/domains/finance/types/pdf-import.types";
import { UNKNOWN_MERCHANT, type NewTransaction } from "@/domains/finance/types/transaction.types";
import { sha256Hex } from "@/domains/finance/utils/file-hash.util";
import { suggestCategory } from "@/domains/finance/utils/categorize.util";
import { suggestCounterpart } from "@/domains/finance/utils/account-match.util";
import { firstOfMonth } from "@/domains/finance/utils/date.util";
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
  accountId: string | null;
  // Null when the upload has no file name (the chat extracts without one).
  originalFilename: string | null;
}

export type CreateImportError =
  "unsupported-modality" | "file-too-large" | "account-not-found" | "duplicate-import" | "storage-failed";
export type ExtractStagedError = "import-not-found" | "invalid-status" | ExtractError;
export interface BatchEntry {
  import: PdfImport;
  extractionError: ExtractStagedError | null;
}
export type ReviewError = "import-not-found" | "line-not-found" | "invalid-status";
export type CategoryError = "import-not-found" | "line-not-found" | "invalid-status";
export type CompleteError = "import-not-found" | "review-pending" | "invalid-status";
export type CounterpartError = "import-not-found" | "line-not-found" | "account-not-found" | "invalid-status";

export interface PdfImportService {
  create(userId: string, upload: PdfUpload): Promise<Result<PdfImport, CreateImportError>>;
  extractStaged(userId: string, importId: string): Promise<Result<PdfImport, ExtractStagedError>>;
  // Extracts every staged import of the batch, then completes each one. Nothing runs before this call (FS-48).
  confirmBatch(userId: string, importIds: string[]): Promise<Result<BatchEntry[], "import-not-found">>;
  getById(userId: string, id: string): Promise<Result<PdfImport, "import-not-found">>;
  list(userId: string): Promise<PdfImportRecord[]>;
  latestConfirmed(userId: string): Promise<PdfImport | null>;
  markLineReviewed(userId: string, importId: string, lineId: string): Promise<Result<PdfImport, ReviewError>>;
  setLineCategory(
    userId: string,
    importId: string,
    lineId: string,
    category: CategoryName,
  ): Promise<Result<PdfImport, CategoryError>>;
  complete(userId: string, importId: string): Promise<Result<PdfImport, CompleteError>>;
  confirmCounterpart(
    userId: string,
    importId: string,
    lineId: string,
    counterpartAccountId: string,
  ): Promise<Result<PdfImport, CounterpartError>>;
}

interface PdfImportServiceDeps {
  importsFor: (userId: string) => PdfImportRepository;
  accountsFor: (userId: string) => AccountRepository;
  storage: ObjectStorage;
  extractSource: ExtractSource;
  runInTransaction: RunInTransaction;
  projection: ProjectionService;
}

export function createPdfImportService({
  importsFor,
  accountsFor,
  storage,
  extractSource,
  runInTransaction,
  projection,
}: PdfImportServiceDeps): PdfImportService {
  const service: PdfImportService = {
    async create(userId, upload) {
      const modality = classifyModality(upload.contentType);
      if (!modality.ok || modality.value !== "pdf") return { ok: false, error: "unsupported-modality" };
      if (upload.bytes.byteLength > MAX_PDF_UPLOAD_BYTES) return { ok: false, error: "file-too-large" };
      if (upload.accountId !== null && (await accountsFor(userId).findById(upload.accountId)) === null) {
        return { ok: false, error: "account-not-found" };
      }

      const repo = importsFor(userId);
      const fileHash = sha256Hex(upload.bytes);
      if ((await repo.findByHash(fileHash)) !== null) return { ok: false, error: "duplicate-import" };

      // The original is stored before the import exists, so an import never points to a missing file (FS-15).
      let r2Key: string;
      try {
        r2Key = await storeOriginalPdf(storage, userId, upload.bytes);
      } catch {
        return { ok: false, error: "storage-failed" };
      }
      // shortcut: a lost race leaves one unreferenced object in storage, a cleanup job can remove it later
      const record = await repo.insert({
        fileHash,
        r2Key,
        accountId: upload.accountId,
        originalFilename: upload.originalFilename,
        byteSize: upload.bytes.byteLength,
        contentType: upload.contentType,
      });
      if (record === null) return { ok: false, error: "duplicate-import" };
      return { ok: true, value: await requireImport(repo, record.id) };
    },
    async extractStaged(userId, importId) {
      const repo = importsFor(userId);
      const current = await loadImport(repo, importId);
      if (current === null) return { ok: false, error: "import-not-found" };
      if (current.status !== "staged") return { ok: false, error: "invalid-status" };

      const original = await storage.get(current.r2Key);
      if (original === null) throw new Error(`pdf_import ${importId} has no stored original`);
      const extraction = await extractSource.extract(original);
      if (!extraction.ok) {
        await repo.setStatus(importId, "failed");
        return { ok: false, error: extraction.error };
      }
      const otherAccounts = (await accountsFor(userId).list(null)).filter(
        (account) => account.id !== current.accountId,
      );
      await repo.storeExtraction(importId, prepareExtraction(extraction.value, otherAccounts));
      return { ok: true, value: await requireImport(repo, importId) };
    },
    async confirmBatch(userId, importIds) {
      const repo = importsFor(userId);
      // Every id is checked first, so one foreign or unknown id stops the whole batch before any extraction.
      for (const id of importIds) {
        if ((await repo.findById(id)) === null) return { ok: false, error: "import-not-found" };
      }
      const entries: BatchEntry[] = [];
      for (const id of importIds) {
        const staged = (await repo.findById(id))?.status === "staged";
        const extraction = staged ? await service.extractStaged(userId, id) : null;
        // The batch waits in review. Nothing is posted until the user saves the import (FS-27).
        const current = await repo.findById(id);
        if (current !== null && canMove(current.status, "under_review")) await repo.setStatus(id, "under_review");
        entries.push({
          import: await requireImport(repo, id),
          extractionError: extraction !== null && !extraction.ok ? extraction.error : null,
        });
      }
      return { ok: true, value: entries };
    },
    async getById(userId, id) {
      const current = await loadImport(importsFor(userId), id);
      if (current === null) return { ok: false, error: "import-not-found" };
      return { ok: true, value: current };
    },
    async list(userId) {
      return importsFor(userId).listRecords();
    },
    async latestConfirmed(userId) {
      const repo = importsFor(userId);
      const record = await repo.findLatestConfirmed();
      return record === null ? null : requireImport(repo, record.id);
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

      // A line with no account cannot be posted, so the import does not complete and the line goes back to review (FS-38).
      const unmatched = current.accountId === null ? current.lines.filter((line) => line.amountCents !== 0) : [];
      if (unmatched.length > 0) {
        for (const line of unmatched) await repo.flagLineForReview(line.id);
        await repo.setStatus(importId, "under_review");
        return { ok: false, error: "review-pending" };
      }
      // The claim and the postings stand or fall together (FS-47). The claim only succeeds once, so a second
      // completion, even a concurrent one, posts nothing.
      const touched = await runInTransaction(async (repositories) => {
        if (!(await repositories.importsFor(userId).claimConfirmation(importId))) return null;
        return postImportedLines(repositories, userId, current);
      });
      if (touched === null) return { ok: false, error: "invalid-status" };
      // Completing an import reconciles the projected balance of every account it posted to (FS-42).
      for (const accountId of touched) await projection.refresh(userId, accountId);
      return { ok: true, value: await requireImport(repo, importId) };
    },
    async confirmCounterpart(userId, importId, lineId, counterpartAccountId) {
      const repo = importsFor(userId);
      const current = await loadImport(repo, importId);
      if (current === null) return { ok: false, error: "import-not-found" };
      if (!current.lines.some((line) => line.id === lineId)) return { ok: false, error: "line-not-found" };
      if (current.status !== "under_review" && current.status !== "audit_pending") {
        return { ok: false, error: "invalid-status" };
      }
      // Another tenant's account reads as not found (FS-20).
      if ((await accountsFor(userId).findById(counterpartAccountId)) === null) {
        return { ok: false, error: "account-not-found" };
      }

      // Only the save posts the leg. The confirmation stores the choice and nothing else (FS-27).
      await repo.confirmCounterpart(lineId, counterpartAccountId);
      return { ok: true, value: await requireImport(repo, importId) };
    },
  };
  return service;
}

// A line whose counterpart the user confirmed becomes a transfer leg of the import's account (FS-47, decision
// 2026-12-14 15:05). Its direction follows the sign of the line. The pairing job matches it with the other side later.
// Any other line with an amount becomes a normal transaction of its account (FS-11, FS-42), suggestions included.
// Returns the ids of the accounts it touched.
async function postImportedLines(
  repositories: TransactionalRepositories,
  userId: string,
  current: PdfImport,
): Promise<Set<string>> {
  const touched = new Set<string>(current.accountId === null ? [] : [current.accountId]);
  for (const line of current.lines) {
    if (line.amountCents === 0) continue;
    // complete() refuses an import without account_id, so every posted line has an account here.
    const accountId = current.accountId;
    if (accountId === null) throw new Error(`pdf_import ${current.id} has a line with no account`);
    touched.add(accountId);
    if (line.counterpartStatus === "confirmed") {
      await postTransferLeg(repositories, userId, accountId, line);
    } else {
      await recordImportedTransaction(repositories, userId, normalTransactionOf(accountId, line));
    }
  }
  return touched;
}

async function postTransferLeg(
  repositories: TransactionalRepositories,
  userId: string,
  accountId: string,
  line: PdfImportLine,
): Promise<void> {
  const leg = await repositories.transactionsFor(userId).insertImported(
    buildTransferLeg({
      accountId,
      description: line.description,
      amountCents: line.amountCents,
      purchaseDate: line.purchaseDate,
    }),
  );
  await recordTransferLeg(repositories, userId, {
    id: leg.id,
    accountId,
    amountCents: line.amountCents,
    purchaseDate: line.purchaseDate,
  });
}

// The amount already carries the sign of the line (negative is an expense), so it is stored as it is (FS-11).
function normalTransactionOf(accountId: string, line: PdfImportLine): NewTransaction {
  return {
    type: "normal",
    description: line.description,
    merchant: UNKNOWN_MERCHANT,
    amountCents: line.amountCents,
    purchaseDate: line.purchaseDate,
    competenceMonth: firstOfMonth(line.purchaseDate),
    statementPeriod: null,
    cardId: null,
    accountId,
    category: line.category,
    installmentId: null,
    tags: [],
  };
}

// The audit (FS-38) flags every line when the sum differs from the total, or when the total is missing.
// A sanitizer flag (FS-32) also marks the line, so it cannot leave review unnoticed.
function prepareExtraction(
  statement: ExtractedStatement,
  otherAccounts: Account[],
): {
  status: ImportStatus;
  statementTotalCents: number | null;
  lines: NewPdfImportLine[];
} {
  const balanced = isStatementBalanced(
    statement.rows.map((row) => row.amountCents),
    statement.statementTotalCents,
  );
  const lines = statement.rows.map((row, index) =>
    toLine(row, index + 1, balanced, statement.confidenceLevel, otherAccounts),
  );
  const status = lines.some((line) => line.flagged) ? "under_review" : "audit_pending";
  return { status, statementTotalCents: statement.statementTotalCents, lines };
}

function toLine(
  row: ExtractedRow,
  linePosition: number,
  balanced: boolean,
  confidenceLevel: ConfidenceLevel,
  otherAccounts: Account[],
): NewPdfImportLine {
  const sanitized = sanitizeExtractedText(row.description);
  const counterpartAccountId = suggestCounterpart(sanitized.text, otherAccounts);
  return {
    linePosition,
    purchaseDate: row.purchaseDate,
    description: sanitized.text,
    amountCents: row.amountCents,
    flagged: !balanced || sanitized.flags.length > 0,
    suggestedCategory: suggestCategory(sanitized.text),
    confidenceLevel,
    counterpartAccountId,
    counterpartStatus: counterpartAccountId === null ? "none" : "suggested",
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
  staged: ["audit_pending", "under_review", "failed"],
  under_review: ["audit_pending", "confirmed"],
  audit_pending: ["under_review", "confirmed"],
  confirmed: [],
  failed: [],
};

// 10 MB. Checked before hashing, storage and extraction (FS-10).
export const MAX_PDF_UPLOAD_BYTES = 10 * 1024 * 1024;
