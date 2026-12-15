import { z } from "zod";
import type { Db } from "@/infra/db";
import type { PdfImportRepository } from "@/domains/finance/ports/pdf-import-repository.port";
import {
  pdfImportLineRowSchema,
  pdfImportRowSchema,
  type NewCategoryHistory,
  type NewPdfImportLine,
  type PdfImportLine,
  type PdfImportRecord,
} from "@/domains/finance/types/pdf-import.types";
import { formatCentsToDecimal } from "@/domains/finance/utils/money.util";

const UNIQUE_VIOLATION = "23505";

// Every query filters by user_id, so another tenant's import reads as not found (FS-20).
export function createPdfImportRepository(db: Db, userId: string): PdfImportRepository {
  return {
    async findByHash(fileHash) {
      const [record] = parseRecords(await db.query(FIND_BY_HASH_SQL, [userId, fileHash]));
      return record ?? null;
    },
    async insert({ fileHash, r2Key, accountId, originalFilename, byteSize, contentType }) {
      try {
        const [record] = parseRecords(
          await db.query(INSERT_IMPORT_SQL, [
            userId,
            fileHash,
            r2Key,
            accountId,
            originalFilename,
            byteSize,
            contentType,
          ]),
        );
        if (record === undefined) throw new Error('INSERT INTO "pdf_import" returned no row');
        return record;
      } catch (error) {
        if (isUniqueViolation(error)) return null;
        throw error;
      }
    },
    async findById(id) {
      const [record] = parseRecords(await db.query(FIND_BY_ID_SQL, [userId, id]));
      return record ?? null;
    },
    async listRecords() {
      return parseRecords(await db.query(LIST_RECORDS_SQL, [userId]));
    },
    async findLatestConfirmed() {
      const [record] = parseRecords(await db.query(FIND_LATEST_CONFIRMED_SQL, [userId]));
      return record ?? null;
    },
    async setStatus(id, status) {
      await db.query(SET_STATUS_SQL, [userId, id, status]);
    },
    async claimConfirmation(id) {
      return (await db.query(CLAIM_CONFIRMATION_SQL, [userId, id])).length === 1;
    },
    async storeExtraction(id, { status, statementTotalCents, lines }) {
      const total = statementTotalCents === null ? null : formatCentsToDecimal(statementTotalCents);
      await db.query(STORE_EXTRACTION_SQL, [userId, id, status, total]);
      for (const line of lines) await insertLine(id, line);
    },
    async listLines(importId) {
      return parseLines(await db.query(LIST_LINES_SQL, [userId, importId]));
    },
    async markLineReviewed(lineId) {
      await db.query(MARK_REVIEWED_SQL, [userId, lineId]);
    },
    async flagLineForReview(lineId) {
      await db.query(FLAG_FOR_REVIEW_SQL, [userId, lineId]);
    },
    async setLineCategory(lineId, category) {
      await db.query(SET_LINE_CATEGORY_SQL, [userId, lineId, category]);
    },
    async confirmCounterpart(lineId, accountId) {
      await db.query(CONFIRM_COUNTERPART_SQL, [userId, lineId, accountId]);
    },
    async appendCategoryHistory(lineId, entry) {
      await insertHistory(lineId, entry);
    },
  };

  async function insertLine(importId: string, line: NewPdfImportLine): Promise<void> {
    await db.query(INSERT_LINE_SQL, [
      userId,
      importId,
      line.linePosition,
      line.purchaseDate,
      line.description,
      formatCentsToDecimal(line.amountCents),
      line.flagged,
      line.suggestedCategory,
      line.confidenceLevel,
      line.counterpartAccountId,
      line.counterpartStatus,
    ]);
  }

  async function insertHistory(lineId: string, entry: NewCategoryHistory): Promise<void> {
    await db.query(INSERT_HISTORY_SQL, [userId, lineId, entry.suggestedCategory, entry.finalCategory]);
  }
}

function isUniqueViolation(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === UNIQUE_VIOLATION;
}

function parseRecords(rows: Record<string, unknown>[]): PdfImportRecord[] {
  return z.array(pdfImportRowSchema).parse(rows);
}

function parseLines(rows: Record<string, unknown>[]): PdfImportLine[] {
  return z.array(pdfImportLineRowSchema).parse(rows);
}

const RECORD_COLUMNS = `id, account_id, status, statement_total, r2_key, original_filename, byte_size, content_type, created_at`;
// The counterpart name is read only for an account of this user, so another tenant's name never shows.
const LINE_COLUMNS = `id, line_position, to_char(purchase_date, 'YYYY-MM-DD') AS purchase_date, description, amount,
  flagged, reviewed, suggested_category, category, counterpart_account_id, counterpart_status,
  (SELECT a.name FROM account a WHERE a.id = pdf_import_line.counterpart_account_id AND a.user_id = $1) AS counterpart_name`;
// A failed import frees its hash (see the migration header), so it is not a match here.
const FIND_BY_HASH_SQL = `SELECT ${RECORD_COLUMNS} FROM pdf_import WHERE user_id = $1 AND file_hash = $2 AND status <> 'failed'`;
const INSERT_IMPORT_SQL = `INSERT INTO pdf_import (user_id, file_hash, r2_key, account_id, original_filename, byte_size, content_type, status) VALUES ($1, $2, $3, $4, $5, $6, $7, 'staged') RETURNING ${RECORD_COLUMNS}`;
const FIND_BY_ID_SQL = `SELECT ${RECORD_COLUMNS} FROM pdf_import WHERE user_id = $1 AND id = $2`;
const LIST_RECORDS_SQL = `SELECT ${RECORD_COLUMNS} FROM pdf_import WHERE user_id = $1 ORDER BY created_at DESC`;
// shortcut: orders by upload time, since the table has no confirmation time yet
const FIND_LATEST_CONFIRMED_SQL = `SELECT ${RECORD_COLUMNS} FROM pdf_import WHERE user_id = $1 AND status = 'confirmed' ORDER BY created_at DESC LIMIT 1`;
const SET_STATUS_SQL = `UPDATE pdf_import SET status = $3 WHERE user_id = $1 AND id = $2`;
const CLAIM_CONFIRMATION_SQL = `UPDATE pdf_import SET status = 'confirmed' WHERE user_id = $1 AND id = $2 AND status IN ('audit_pending', 'under_review') RETURNING id`;
const STORE_EXTRACTION_SQL = `UPDATE pdf_import SET status = $3, statement_total = $4 WHERE user_id = $1 AND id = $2`;
const INSERT_LINE_SQL = `INSERT INTO pdf_import_line (user_id, pdf_import_id, line_position, purchase_date, description, amount, flagged, suggested_category, origin, confidence_level, counterpart_account_id, counterpart_status)
  VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'PDF', $9, $10, $11)`;
const LIST_LINES_SQL = `SELECT ${LINE_COLUMNS} FROM pdf_import_line WHERE user_id = $1 AND pdf_import_id = $2 ORDER BY line_position`;
const MARK_REVIEWED_SQL = `UPDATE pdf_import_line SET reviewed = true WHERE user_id = $1 AND id = $2`;
const FLAG_FOR_REVIEW_SQL = `UPDATE pdf_import_line SET flagged = true, reviewed = false WHERE user_id = $1 AND id = $2`;
const SET_LINE_CATEGORY_SQL = `UPDATE pdf_import_line SET category = $3 WHERE user_id = $1 AND id = $2`;
const CONFIRM_COUNTERPART_SQL = `UPDATE pdf_import_line SET counterpart_account_id = $3, counterpart_status = 'confirmed' WHERE user_id = $1 AND id = $2`;
const INSERT_HISTORY_SQL = `INSERT INTO category_history (user_id, pdf_import_line_id, suggested_category, final_category)
  VALUES ($1, $2, $3, $4)`;
