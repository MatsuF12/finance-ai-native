import { classifyModality, sanitizeExtractedText } from "@/domains/ai";
import type { UserDocumentIndexer } from "@/domains/rag";
import type { AccountRepository } from "@/domains/finance/ports/account-repository.port";
import type { PdfImportRepository } from "@/domains/finance/ports/pdf-import-repository.port";
import type { RunInTransaction, TransactionalRepositories } from "@/domains/finance/ports/unit-of-work.port";
import { failureReason } from "@/domains/finance/services/cron-run.service";
import { storeOriginalPdf } from "@/domains/finance/services/original-pdf.service";
import type { ProjectionService } from "@/domains/finance/services/projection.service";
import { recordImportedTransaction } from "@/domains/finance/services/transaction.service";
import { buildTransferLeg, recordTransferLeg } from "@/domains/finance/services/transfer.service";
import type { Account } from "@/domains/finance/types/account.types";
import { extractionFailureMessage } from "@/domains/finance/types/pdf-import-failure.types";
import type { CategoryName } from "@/domains/finance/types/category.types";
import type {
  ConfirmationStatus,
  ImportConfirmation,
  ImportStatus,
  NewPdfImportLine,
  PdfImport,
  PdfImportLine,
  PdfImportRecord,
  StatementPeriod,
} from "@/domains/finance/types/pdf-import.types";
import { UNKNOWN_MERCHANT, type NewTransaction } from "@/domains/finance/types/transaction.types";
import { sha256Hex } from "@/domains/finance/utils/file-hash.util";
import { suggestCategory } from "@/domains/finance/utils/categorize.util";
import { suggestCounterpart } from "@/domains/finance/utils/account-match.util";
import { firstOfMonth } from "@/domains/finance/utils/date.util";
import { isStatementBalanced } from "@/domains/finance/utils/statement-audit.util";
import { statementPeriodOf } from "@/domains/finance/utils/statement-period.util";
import { statementPeriodFor } from "@/domains/finance/utils/statement-cycle.util";
import type { CardRepository } from "@/domains/finance/ports/card-repository.port";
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
  cardId: string | null;
  statementPeriod: string | null;
  originalFilename: string | null;
}

export type CreateImportError =
  | "unsupported-modality"
  | "file-too-large"
  | "account-not-found"
  | "account-required"
  | "card-not-found"
  | "card-account-mismatch"
  | "invalid-statement-cycle"
  | "duplicate-import"
  | "storage-failed"
  | "invalid-pdf";
export type ExtractStagedError = "import-not-found" | "invalid-status" | ExtractError;
export interface BatchEntry {
  import: PdfImport;
}
export type ReviewError = "import-not-found" | "line-not-found" | "invalid-status";
export type DiscardError = "import-not-found" | "invalid-status";
export type ConflictResolution = "keep_existing" | "replace";
export type ConflictError = "import-not-found" | "invalid-status" | "conflict-with-confirmed";
export type CategoryError = "import-not-found" | "line-not-found" | "invalid-status";
export type CompleteError =
  "import-not-found" | "review-pending" | "invalid-status" | "idempotency-key-reused" | "confirmation-in-progress";
export type CounterpartError = "import-not-found" | "line-not-found" | "account-not-found" | "invalid-status";
export type HideError = "import-not-found";
export type RemoveError = "import-not-found" | "confirmed-import";

export interface PdfImportService {
  create(userId: string, upload: PdfUpload): Promise<Result<PdfImport, CreateImportError>>;
  extractStaged(userId: string, importId: string): Promise<Result<PdfImport, ExtractStagedError>>;
  confirmBatch(userId: string, importIds: string[]): Promise<Result<BatchEntry[], "import-not-found">>;
  getById(userId: string, id: string): Promise<Result<PdfImport, "import-not-found">>;
  list(userId: string, options?: { includeHidden?: boolean }): Promise<PdfImportRecord[]>;
  hide(userId: string, importId: string): Promise<Result<PdfImport, HideError>>;
  remove(userId: string, importId: string): Promise<Result<null, RemoveError>>;
  latestConfirmed(userId: string): Promise<PdfImport | null>;
  markLineReviewed(userId: string, importId: string, lineId: string): Promise<Result<PdfImport, ReviewError>>;
  setLineCategory(
    userId: string,
    importId: string,
    lineId: string,
    category: CategoryName,
  ): Promise<Result<PdfImport, CategoryError>>;
  complete(userId: string, importId: string, idempotencyKey: string | null): Promise<Result<PdfImport, CompleteError>>;
  discard(userId: string, importId: string): Promise<Result<PdfImport, DiscardError>>;
  resolveConflict(
    userId: string,
    importId: string,
    resolution: ConflictResolution,
  ): Promise<Result<PdfImport, ConflictError>>;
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
  cardsFor: (userId: string) => CardRepository;
  storage: ObjectStorage;
  extractSource: ExtractSource;
  runInTransaction: RunInTransaction;
  projection: ProjectionService;
  documentIndexer?: UserDocumentIndexer;
}

export function createPdfImportService({
  importsFor,
  accountsFor,
  cardsFor,
  storage,
  extractSource,
  runInTransaction,
  projection,
  documentIndexer,
}: PdfImportServiceDeps): PdfImportService {
  async function invoiceOf(userId: string, upload: PdfUpload): Promise<Result<Invoice | null, CreateImportError>> {
    if (upload.cardId === null && upload.statementPeriod === null) return { ok: true, value: null };
    if (upload.cardId === null || upload.statementPeriod === null)
      return { ok: false, error: "invalid-statement-cycle" };
    if (upload.accountId === null) return { ok: false, error: "account-required" };
    const card = await cardsFor(userId).findById(upload.cardId);
    if (card === null) return { ok: false, error: "card-not-found" };
    if (card.accountId !== null && card.accountId !== upload.accountId) {
      return { ok: false, error: "card-account-mismatch" };
    }
    if (statementPeriodFor(upload.statementPeriod, card.closingDay) !== upload.statementPeriod) {
      return { ok: false, error: "invalid-statement-cycle" };
    }
    return { ok: true, value: { cardId: card.id, cycleStart: upload.statementPeriod, closingDay: card.closingDay } };
  }

  async function indexImported(userId: string, imported: PdfImport): Promise<void> {
    if (documentIndexer === undefined) return;
    try {
      const result = await documentIndexer.index(userId, imported);
      if (!result.ok) logIndexFailure(result.error.code);
    } catch (error) {
      logIndexFailure(failureReason(error));
    }
  }

  async function clearIndex(userId: string, importIds: string[]): Promise<void> {
    if (documentIndexer === undefined) return;
    for (const importId of importIds) {
      try {
        const result = await documentIndexer.removeDocument(userId, importId);
        if (!result.ok) logCleanupFailure(result.error.code);
      } catch (error) {
        logCleanupFailure(failureReason(error));
      }
    }
  }

  async function removeOrphan(userId: string, key: string): Promise<void> {
    if (!key.startsWith(`pdf/${userId}/`)) return;
    try {
      await storage.delete(key);
    } catch (error) {
      console.error(
        JSON.stringify({ message: "pdf import could not remove orphan object", reason: failureReason(error) }),
      );
    }
  }

  async function cycleOf(userId: string, current: PdfImport): Promise<Cycle | null> {
    if (current.cardId === null) return null;
    const card = await cardsFor(userId).findById(current.cardId);
    if (card === null || current.periodStart === null) {
      throw new Error(`pdf_import ${current.id} has a card without a cycle`);
    }
    return { start: current.periodStart, closingDay: card.closingDay };
  }

  async function resolveInTransaction(
    userId: string,
    current: PdfImport,
    scope: Scope,
    resolution: ConflictResolution,
  ): Promise<string[] | ConflictRejected["reason"]> {
    const target: ImportStatus = current.lines.length === 0 ? "staged" : "under_review";
    const discarded: string[] = [];
    try {
      await runInTransaction(async (repositories) => {
        const imports = repositories.importsFor(userId);
        await imports.lockScope(lockKeyOf(userId, scope));
        if (resolution === "keep_existing") {
          if (!(await imports.moveStatus(current.id, ["conflict"], "discarded"))) {
            throw new ConflictRejected("invalid-status");
          }
          discarded.push(current.id);
          return;
        }
        if (!(await imports.moveStatus(current.id, ["conflict"], target))) {
          throw new ConflictRejected("invalid-status");
        }
        for (const rival of await rivalsOf(imports, scope, current.id)) {
          if (!(await imports.moveStatus(rival.id, OPEN_STATUSES, "discarded"))) {
            throw new ConflictRejected("conflict-with-confirmed");
          }
          discarded.push(rival.id);
        }
      });
      return discarded;
    } catch (error) {
      if (error instanceof ConflictRejected) return error.reason;
      throw error;
    }
  }

  const service: PdfImportService = {
    async create(userId, upload) {
      const modality = classifyModality(upload.contentType);
      if (!modality.ok || modality.value !== "pdf") return { ok: false, error: "unsupported-modality" };
      if (upload.bytes.byteLength > MAX_PDF_UPLOAD_BYTES) return { ok: false, error: "file-too-large" };
      if (!hasPdfSignature(upload.bytes)) return { ok: false, error: "invalid-pdf" };
      if (upload.accountId !== null && (await accountsFor(userId).findById(upload.accountId)) === null) {
        return { ok: false, error: "account-not-found" };
      }
      const invoice = await invoiceOf(userId, upload);
      if (!invoice.ok) return invoice;

      const repo = importsFor(userId);
      const fileHash = sha256Hex(upload.bytes);
      if ((await repo.findByHash(fileHash)) !== null) return { ok: false, error: "duplicate-import" };

      let r2Key: string;
      try {
        r2Key = await storeOriginalPdf(storage, userId, upload.bytes);
      } catch {
        return { ok: false, error: "storage-failed" };
      }
      const record = await runInTransaction(async (repositories) => {
        const imports = repositories.importsFor(userId);
        const base = {
          fileHash,
          r2Key,
          accountId: upload.accountId,
          originalFilename: upload.originalFilename,
          byteSize: upload.bytes.byteLength,
          contentType: upload.contentType,
        };
        const target = invoice.value;
        if (target === null) return imports.insert({ ...base, cardId: null, cycleStart: null, status: "staged" });
        const scope: Scope = { kind: "cycle", cardId: target.cardId, cycleStart: target.cycleStart };
        await imports.lockScope(lockKeyOf(userId, scope));
        const rivals = await rivalsOf(imports, scope, null);
        return imports.insert({
          ...base,
          cardId: target.cardId,
          cycleStart: target.cycleStart,
          status: rivals.length > 0 ? "conflict" : "staged",
        });
      }).catch(async (error: unknown) => {
        await removeOrphan(userId, r2Key);
        throw error;
      });
      if (record === null) {
        await removeOrphan(userId, r2Key);
        return { ok: false, error: "duplicate-import" };
      }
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
        const message = extractionFailureMessage(extraction.error, current.cardId !== null);
        await repo.setFailure(importId, extraction.error, message);
        return { ok: false, error: extraction.error };
      }
      if (!totalFecha(extraction.value)) {
        await repo.setFailure(
          importId,
          "conferencia-divergente",
          extractionFailureMessage("conferencia-divergente", current.cardId !== null),
        );
        return { ok: false, error: "conferencia-divergente" };
      }
      const otherAccounts =
        current.cardId === null
          ? (await accountsFor(userId).list(null)).filter((account) => account.id !== current.accountId)
          : [];
      const prepared = prepareExtraction(extraction.value, otherAccounts, await cycleOf(userId, current));
      await runInTransaction(async (repositories) => {
        const imports = repositories.importsFor(userId);
        const status = await statusAfterRivals(imports, userId, current, prepared);
        await imports.storeExtraction(importId, {
          ...prepared,
          status,
          period: current.cardId === null ? prepared.period : null,
        });
      });
      const imported = await requireImport(repo, importId);
      await indexImported(userId, imported);
      return { ok: true, value: imported };
    },
    async confirmBatch(userId, importIds) {
      const repo = importsFor(userId);
      for (const id of importIds) {
        if ((await repo.findById(id)) === null) return { ok: false, error: "import-not-found" };
      }
      const entries: BatchEntry[] = [];
      for (const id of importIds) {
        const staged = (await repo.findById(id))?.status === "staged";
        if (staged) await service.extractStaged(userId, id);
        const current = await repo.findById(id);
        if (current?.status === "audit_pending") await repo.setStatus(id, "under_review");
        entries.push({ import: await requireImport(repo, id) });
      }
      return { ok: true, value: entries };
    },
    async getById(userId, id) {
      const current = await loadImport(importsFor(userId), id);
      if (current === null) return { ok: false, error: "import-not-found" };
      return { ok: true, value: current };
    },
    async list(userId, options) {
      return importsFor(userId).listRecords(options?.includeHidden === true);
    },
    async hide(userId, importId) {
      const repo = importsFor(userId);
      if (!(await repo.hide(importId))) return { ok: false, error: "import-not-found" };
      return { ok: true, value: await requireImport(repo, importId) };
    },
    async remove(userId, importId) {
      const outcome = await runInTransaction(async (repositories) => {
        const imports = repositories.importsFor(userId);
        const record = await imports.findById(importId);
        if (record === null) return "import-not-found" as const;
        if (record.status === "confirmed") return "confirmed-import" as const;
        await imports.deleteConfirmations(importId);
        await imports.deleteCategoryHistory(importId);
        await imports.deleteLines(importId);
        await imports.deleteRecord(importId);
        return "removed" as const;
      });
      if (outcome !== "removed") return { ok: false, error: outcome };
      await clearIndex(userId, [importId]);
      return { ok: true, value: null };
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

      await repo.setLineCategory(lineId, category);
      await repo.appendCategoryHistory(lineId, { suggestedCategory: line.suggestedCategory, finalCategory: category });
      return { ok: true, value: await requireImport(repo, importId) };
    },
    async complete(userId, importId, idempotencyKey) {
      const repo = importsFor(userId);
      const current = await loadImport(repo, importId);
      if (current === null) return { ok: false, error: "import-not-found" };
      if (idempotencyKey !== null) {
        const stored = await repo.findConfirmation(idempotencyKey);
        if (stored !== null) return replayConfirmation(repo, importId, stored);
      }
      if (current.lines.some((line) => line.flagged && !line.reviewed)) return { ok: false, error: "review-pending" };
      if (!canMove(current.status, "confirmed")) return { ok: false, error: "invalid-status" };

      const unmatched = current.accountId === null ? current.lines.filter((line) => line.amountCents !== 0) : [];
      if (unmatched.length > 0) {
        for (const line of unmatched) await repo.flagLineForReview(line.id);
        await repo.setStatus(importId, "under_review");
        return { ok: false, error: "review-pending" };
      }
      const outcome = await runInTransaction((repositories) => postOnce(repositories, userId, current, idempotencyKey));
      if (outcome.kind === "replayed") {
        if (outcome.stored === null) return { ok: false, error: "invalid-status" };
        return replayConfirmation(repo, importId, outcome.stored);
      }
      if (outcome.kind === "lost") return { ok: false, error: "invalid-status" };
      for (const accountId of outcome.touched) await projection.refresh(userId, accountId);
      return { ok: true, value: await requireImport(repo, importId) };
    },
    async discard(userId, importId) {
      const repo = importsFor(userId);
      const current = await loadImport(repo, importId);
      if (current === null) return { ok: false, error: "import-not-found" };
      if (!canMove(current.status, "discarded")) return { ok: false, error: "invalid-status" };
      if (!(await repo.moveStatus(importId, DISCARDABLE, "discarded"))) return { ok: false, error: "invalid-status" };
      await clearIndex(userId, [importId]);
      return { ok: true, value: await requireImport(repo, importId) };
    },
    async resolveConflict(userId, importId, resolution) {
      const repo = importsFor(userId);
      const current = await loadImport(repo, importId);
      if (current === null) return { ok: false, error: "import-not-found" };
      const scope = scopeOf(current);
      if (current.status !== "conflict" || scope === null) return { ok: false, error: "invalid-status" };
      const outcome = await resolveInTransaction(userId, current, scope, resolution);
      if (!Array.isArray(outcome)) return { ok: false, error: outcome };
      await clearIndex(userId, outcome);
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
      if ((await accountsFor(userId).findById(counterpartAccountId)) === null) {
        return { ok: false, error: "account-not-found" };
      }

      await repo.confirmCounterpart(lineId, counterpartAccountId);
      return { ok: true, value: await requireImport(repo, importId) };
    },
  };
  return service;
}

type PostOutcome =
  { kind: "posted"; touched: Set<string> } | { kind: "replayed"; stored: ImportConfirmation | null } | { kind: "lost" };

async function postOnce(
  repositories: TransactionalRepositories,
  userId: string,
  current: PdfImport,
  idempotencyKey: string | null,
): Promise<PostOutcome> {
  const imports = repositories.importsFor(userId);
  if (idempotencyKey !== null && !(await imports.insertConfirmation(idempotencyKey, current.id))) {
    return { kind: "replayed", stored: await imports.findConfirmation(idempotencyKey) };
  }
  if (!(await imports.claimConfirmation(current.id))) {
    if (idempotencyKey !== null) await imports.setConfirmationStatus(idempotencyKey, "failed");
    return { kind: "lost" };
  }
  const touched = await postImportedLines(repositories, userId, current);
  if (idempotencyKey !== null) await imports.setConfirmationStatus(idempotencyKey, "confirmed");
  return { kind: "posted", touched };
}

async function replayConfirmation(
  repo: PdfImportRepository,
  importId: string,
  stored: ImportConfirmation,
): Promise<Result<PdfImport, CompleteError>> {
  if (stored.pdfImportId !== importId) return { ok: false, error: "idempotency-key-reused" };
  switch (stored.status) {
    case "confirmed":
      return { ok: true, value: await requireImport(repo, importId) };
    case "processing":
      return { ok: false, error: "confirmation-in-progress" };
    case "failed":
      return { ok: false, error: "invalid-status" };
    default: {
      const unreachable: ConfirmationStatus = stored.status;
      throw new Error(`unknown confirmation status ${unreachable}`);
    }
  }
}

async function postImportedLines(
  repositories: TransactionalRepositories,
  userId: string,
  current: PdfImport,
): Promise<Set<string>> {
  const touched = new Set<string>(current.accountId === null ? [] : [current.accountId]);
  for (const line of current.lines) {
    if (line.amountCents === 0) continue;
    const accountId = current.accountId;
    if (accountId === null) throw new Error(`pdf_import ${current.id} has a line with no account`);
    touched.add(accountId);
    if (line.counterpartStatus === "confirmed" && current.cardId === null) {
      await postTransferLeg(repositories, userId, accountId, line);
    } else {
      await recordImportedTransaction(repositories, userId, normalTransactionOf(current, line));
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

function normalTransactionOf(current: PdfImport, line: PdfImportLine): NewTransaction {
  return {
    type: "normal",
    description: line.description,
    merchant: UNKNOWN_MERCHANT,
    amountCents: line.amountCents,
    purchaseDate: line.purchaseDate,
    competenceMonth: firstOfMonth(line.purchaseDate),
    statementPeriod: current.cardId === null ? null : current.periodStart,
    cardId: current.cardId,
    accountId: current.cardId === null ? current.accountId : null,
    category: line.category,
    installmentId: null,
    tags: [],
  };
}

interface PreparedExtraction {
  status: ImportStatus;
  statementTotalCents: number | null;
  period: StatementPeriod | null;
  lines: NewPdfImportLine[];
}

function prepareExtraction(
  statement: ExtractedStatement,
  otherAccounts: Account[],
  cycle: Cycle | null,
): PreparedExtraction {
  const balanced = isStatementBalanced(
    statement.rows.map((row) => row.amountCents),
    statement.statementTotalCents,
  );
  const lines = statement.rows.map((row, index) =>
    toLine(row, index + 1, balanced, statement.confidenceLevel, otherAccounts, cycle),
  );
  const status = lines.some((line) => line.flagged) ? "under_review" : "audit_pending";
  return {
    status,
    statementTotalCents: statement.statementTotalCents,
    period: cycle === null ? statementPeriodOf(lines) : null,
    lines,
  };
}

function toLine(
  row: ExtractedRow,
  linePosition: number,
  balanced: boolean,
  confidenceLevel: ConfidenceLevel,
  otherAccounts: Account[],
  cycle: Cycle | null,
): NewPdfImportLine {
  const sanitized = sanitizeExtractedText(row.description);
  const counterpartAccountId = suggestCounterpart(sanitized.text, otherAccounts);
  return {
    linePosition,
    purchaseDate: row.purchaseDate,
    description: sanitized.text,
    amountCents: row.amountCents,
    flagged: !balanced || sanitized.flags.length > 0 || isOutsideCycle(row.purchaseDate, cycle),
    suggestedCategory: suggestCategory(sanitized.text),
    confidenceLevel,
    counterpartAccountId,
    counterpartStatus: counterpartAccountId === null ? "none" : "suggested",
  };
}

function isOutsideCycle(purchaseDate: string, cycle: Cycle | null): boolean {
  return cycle !== null && statementPeriodFor(purchaseDate, cycle.closingDay) !== cycle.start;
}

type Scope =
  | { kind: "cycle"; cardId: string; cycleStart: string }
  | { kind: "period"; accountId: string; period: StatementPeriod };

interface Invoice {
  cardId: string;
  cycleStart: string;
  closingDay: number;
}

interface Cycle {
  start: string;
  closingDay: number;
}

function totalFecha(statement: ExtractedStatement): boolean {
  if (statement.statementTotalCents === null) return true;
  return isStatementBalanced(
    statement.rows.map((row) => row.amountCents),
    statement.statementTotalCents,
  );
}

function scopeOf(current: PdfImport): Scope | null {
  if (current.cardId !== null) {
    return current.periodStart === null
      ? null
      : { kind: "cycle", cardId: current.cardId, cycleStart: current.periodStart };
  }
  if (current.accountId === null || current.periodStart === null || current.periodEnd === null) return null;
  return {
    kind: "period",
    accountId: current.accountId,
    period: { start: current.periodStart, end: current.periodEnd },
  };
}

function lockKeyOf(userId: string, scope: Scope): string {
  if (scope.kind === "cycle") return `${userId}:card:${scope.cardId}:${scope.cycleStart}`;
  return `${userId}:${scope.accountId}:${scope.period.start}:${scope.period.end}`;
}

function rivalsOf(imports: PdfImportRepository, scope: Scope, exceptId: string | null): Promise<PdfImportRecord[]> {
  if (scope.kind === "cycle") return imports.findCycleRivals(scope.cardId, scope.cycleStart, exceptId);
  return imports.findPeriodRivals(scope.accountId, scope.period, exceptId);
}

async function statusAfterRivals(
  imports: PdfImportRepository,
  userId: string,
  current: PdfImport,
  prepared: PreparedExtraction,
): Promise<ImportStatus> {
  if (current.cardId !== null || current.accountId === null || prepared.period === null) return prepared.status;
  const scope: Scope = { kind: "period", accountId: current.accountId, period: prepared.period };
  await imports.lockScope(lockKeyOf(userId, scope));
  return (await rivalsOf(imports, scope, current.id)).length > 0 ? "conflict" : prepared.status;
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

const TRANSITIONS: Record<ImportStatus, readonly ImportStatus[]> = {
  processing: ["audit_pending", "under_review", "failed"],
  staged: ["audit_pending", "under_review", "failed", "discarded"],
  under_review: ["audit_pending", "confirmed", "discarded"],
  audit_pending: ["under_review", "confirmed", "discarded"],
  conflict: ["staged", "under_review", "discarded"],
  confirmed: [],
  failed: ["discarded"],
  discarded: [],
};
const DISCARDABLE: readonly ImportStatus[] = ["staged", "audit_pending", "under_review", "conflict", "failed"];
const OPEN_STATUSES: readonly ImportStatus[] = ["staged", "audit_pending", "under_review", "conflict"];

class ConflictRejected extends Error {
  readonly reason: "invalid-status" | "conflict-with-confirmed";

  constructor(reason: "invalid-status" | "conflict-with-confirmed") {
    super(reason);
    this.reason = reason;
  }
}

export const MAX_PDF_UPLOAD_BYTES = 10 * 1024 * 1024;

const PDF_SIGNATURE = new TextEncoder().encode("%PDF-");

function hasPdfSignature(bytes: Uint8Array): boolean {
  return PDF_SIGNATURE.every((byte, index) => bytes[index] === byte);
}

function logIndexFailure(reason: string): void {
  console.error(JSON.stringify({ message: "user document indexing failed", reason }));
}

function logCleanupFailure(reason: string): void {
  console.error(JSON.stringify({ message: "user document cleanup failed", reason }));
}
