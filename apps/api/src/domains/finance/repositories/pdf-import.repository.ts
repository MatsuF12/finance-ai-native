import { z } from "zod";
import type { Db } from "@/infra/db";
import type { PdfImportRepository } from "@/domains/finance/ports/pdf-import-repository.port";
import {
  confirmationStatusSchema,
  pdfImportLineRowSchema,
  pdfImportRowSchema,
  type ImportConfirmation,
  type NewCategoryHistory,
  type NewPdfImportLine,
  type PdfImportLine,
  type PdfImportRecord,
} from "@/domains/finance/types/pdf-import.types";
import { formatCentsToDecimal } from "@/domains/finance/utils/money.util";

export function createPdfImportRepository(db: Db, userId: string): PdfImportRepository {
  return {
    async findByHash(fileHash) {
      const [record] = parseRecords(await db.query(FIND_BY_HASH_SQL, [userId, fileHash]));
      return record ?? null;
    },
    async insert({ fileHash, r2Key, accountId, cardId, cycleStart, status, originalFilename, byteSize, contentType }) {
      const [record] = parseRecords(
        await db.query(INSERT_IMPORT_SQL, [
          userId,
          fileHash,
          r2Key,
          accountId,
          cardId,
          cycleStart,
          status,
          originalFilename,
          byteSize,
          contentType,
        ]),
      );
      return record ?? null;
    },
    async findById(id) {
      const [record] = parseRecords(await db.query(FIND_BY_ID_SQL, [userId, id]));
      return record ?? null;
    },
    async findActiveIds(ids) {
      if (ids.length === 0) return [];
      return (await db.query(FIND_ACTIVE_IDS_SQL, [userId, ids])).map((row) => String(row.id));
    },
    async listRecords(includeHidden) {
      return parseRecords(await db.query(LIST_RECORDS_SQL, [userId, includeHidden]));
    },
    async hide(id) {
      return (await db.query(HIDE_SQL, [userId, id])).length === 1;
    },
    async deleteConfirmations(importId) {
      await db.query(DELETE_CONFIRMATIONS_SQL, [userId, importId]);
    },
    async deleteCategoryHistory(importId) {
      await db.query(DELETE_CATEGORY_HISTORY_SQL, [userId, importId]);
    },
    async deleteLines(importId) {
      await db.query(DELETE_LINES_SQL, [userId, importId]);
    },
    async deleteRecord(id) {
      await db.query(DELETE_RECORD_SQL, [userId, id]);
    },
    async findLatestConfirmed() {
      const [record] = parseRecords(await db.query(FIND_LATEST_CONFIRMED_SQL, [userId]));
      return record ?? null;
    },
    async setStatus(id, status) {
      await db.query(SET_STATUS_SQL, [userId, id, status]);
    },
    async setFailure(id, code, message) {
      await db.query(SET_FAILURE_SQL, [userId, id, code, message]);
    },
    async moveStatus(id, from, to) {
      return (await db.query(MOVE_STATUS_SQL, [userId, id, `{${from.join(",")}}`, to])).length === 1;
    },
    async claimConfirmation(id) {
      return (await db.query(CLAIM_CONFIRMATION_SQL, [userId, id])).length === 1;
    },
    async storeExtraction(id, { status, statementTotalCents, period, lines }) {
      const total = statementTotalCents === null ? null : formatCentsToDecimal(statementTotalCents);
      await db.query(STORE_EXTRACTION_SQL, [userId, id, status, total, period?.start ?? null, period?.end ?? null]);
      for (const line of lines) await insertLine(id, line);
    },
    async findPeriodRivals(accountId, period, exceptId) {
      return parseRecords(
        await db.query(FIND_PERIOD_RIVALS_SQL, [userId, accountId, period.start, period.end, exceptId]),
      );
    },
    async findCycleRivals(cardId, cycleStart, exceptId) {
      return parseRecords(await db.query(FIND_CYCLE_RIVALS_SQL, [userId, cardId, cycleStart, exceptId]));
    },
    async lockScope(lockKey) {
      await db.query(LOCK_SCOPE_SQL, [lockKey]);
    },
    async insertConfirmation(idempotencyKey, importId) {
      const inserted = await db.query(INSERT_CONFIRMATION_SQL, [userId, importId, idempotencyKey]);
      return inserted.length === 1;
    },
    async findConfirmation(idempotencyKey) {
      const [row] = parseConfirmations(await db.query(FIND_CONFIRMATION_SQL, [userId, idempotencyKey]));
      return row ?? null;
    },
    async setConfirmationStatus(idempotencyKey, status) {
      await db.query(SET_CONFIRMATION_STATUS_SQL, [userId, idempotencyKey, status]);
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

function parseRecords(rows: Record<string, unknown>[]): PdfImportRecord[] {
  return z.array(pdfImportRowSchema).parse(rows);
}

function parseLines(rows: Record<string, unknown>[]): PdfImportLine[] {
  return z.array(pdfImportLineRowSchema).parse(rows);
}

function parseConfirmations(rows: Record<string, unknown>[]): ImportConfirmation[] {
  return z
    .array(z.object({ pdf_import_id: z.uuid(), status: confirmationStatusSchema }))
    .parse(rows)
    .map((row): ImportConfirmation => ({ pdfImportId: row.pdf_import_id, status: row.status }));
}

const RECORD_COLUMNS = `id, account_id, card_id, status, failure_code, failure_message, statement_total,
  to_char(period_start, 'YYYY-MM-DD') AS period_start, to_char(period_end, 'YYYY-MM-DD') AS period_end,
  r2_key, original_filename, byte_size, content_type, created_at`;
const LINE_COLUMNS = `id, line_position, to_char(purchase_date, 'YYYY-MM-DD') AS purchase_date, description, amount,
  flagged, reviewed, suggested_category, category, counterpart_account_id, counterpart_status,
  (SELECT a.name FROM account a WHERE a.id = pdf_import_line.counterpart_account_id AND a.user_id = $1) AS counterpart_name`;
const FIND_BY_HASH_SQL = `SELECT ${RECORD_COLUMNS} FROM pdf_import WHERE user_id = $1 AND file_hash = $2 AND status NOT IN ('failed', 'discarded')`;
const INSERT_IMPORT_SQL = `INSERT INTO pdf_import (user_id, file_hash, r2_key, account_id, card_id, period_start, status, original_filename, byte_size, content_type)
  VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
  ON CONFLICT (user_id, file_hash) WHERE status NOT IN ('failed', 'discarded') DO NOTHING
  RETURNING ${RECORD_COLUMNS}`;
const FIND_BY_ID_SQL = `SELECT ${RECORD_COLUMNS} FROM pdf_import WHERE user_id = $1 AND id = $2`;
const FIND_ACTIVE_IDS_SQL = `SELECT id FROM pdf_import WHERE user_id = $1 AND id::text = ANY($2::text[]) AND hidden_at IS NULL AND status NOT IN ('failed', 'discarded')`;
const LIST_RECORDS_SQL = `SELECT ${RECORD_COLUMNS} FROM pdf_import WHERE user_id = $1 AND ($2::boolean OR hidden_at IS NULL) ORDER BY created_at DESC`;
const HIDE_SQL = `UPDATE pdf_import SET hidden_at = COALESCE(hidden_at, now()) WHERE user_id = $1 AND id = $2 RETURNING id`;
const DELETE_CONFIRMATIONS_SQL = `DELETE FROM import_confirmation WHERE user_id = $1 AND pdf_import_id = $2`;
const DELETE_CATEGORY_HISTORY_SQL = `DELETE FROM category_history WHERE user_id = $1 AND pdf_import_line_id IN (SELECT id FROM pdf_import_line WHERE user_id = $1 AND pdf_import_id = $2)`;
const DELETE_LINES_SQL = `DELETE FROM pdf_import_line WHERE user_id = $1 AND pdf_import_id = $2`;
const DELETE_RECORD_SQL = `DELETE FROM pdf_import WHERE user_id = $1 AND id = $2`;
const FIND_LATEST_CONFIRMED_SQL = `SELECT ${RECORD_COLUMNS} FROM pdf_import WHERE user_id = $1 AND status = 'confirmed' ORDER BY created_at DESC LIMIT 1`;
const MOVE_STATUS_SQL = `UPDATE pdf_import SET status = $4 WHERE user_id = $1 AND id = $2 AND status = ANY($3::import_status[]) RETURNING id`;
const SET_STATUS_SQL = `UPDATE pdf_import SET status = $3 WHERE user_id = $1 AND id = $2`;
const SET_FAILURE_SQL = `UPDATE pdf_import SET status = 'failed', failure_code = $3, failure_message = $4 WHERE user_id = $1 AND id = $2`;
const CLAIM_CONFIRMATION_SQL = `UPDATE pdf_import SET status = 'confirmed' WHERE user_id = $1 AND id = $2 AND status IN ('audit_pending', 'under_review') RETURNING id`;
const STORE_EXTRACTION_SQL = `UPDATE pdf_import SET status = $3, statement_total = $4,
  period_start = COALESCE($5::date, period_start), period_end = COALESCE($6::date, period_end)
  WHERE user_id = $1 AND id = $2`;
const FIND_PERIOD_RIVALS_SQL = `SELECT ${RECORD_COLUMNS} FROM pdf_import
  WHERE user_id = $1 AND account_id = $2 AND card_id IS NULL AND period_start = $3 AND period_end = $4
    AND status NOT IN ('failed', 'discarded') AND ($5::uuid IS NULL OR id <> $5::uuid)
  ORDER BY created_at DESC`;
const FIND_CYCLE_RIVALS_SQL = `SELECT ${RECORD_COLUMNS} FROM pdf_import
  WHERE user_id = $1 AND card_id = $2 AND period_start = $3
    AND status NOT IN ('failed', 'discarded') AND ($4::uuid IS NULL OR id <> $4::uuid)
  ORDER BY created_at DESC`;
const LOCK_SCOPE_SQL = `SELECT pg_advisory_xact_lock(hashtext($1))`;
const INSERT_CONFIRMATION_SQL = `INSERT INTO import_confirmation (user_id, pdf_import_id, idempotency_key) VALUES ($1, $2, $3)
  ON CONFLICT (user_id, idempotency_key) DO NOTHING RETURNING id`;
const FIND_CONFIRMATION_SQL = `SELECT pdf_import_id, status FROM import_confirmation WHERE user_id = $1 AND idempotency_key = $2`;
const SET_CONFIRMATION_STATUS_SQL = `UPDATE import_confirmation SET status = $3, updated_at = now() WHERE user_id = $1 AND idempotency_key = $2`;
const INSERT_LINE_SQL = `INSERT INTO pdf_import_line (user_id, pdf_import_id, line_position, purchase_date, description, amount, flagged, suggested_category, origin, confidence_level, counterpart_account_id, counterpart_status)
  VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'PDF', $9, $10, $11)`;
const LIST_LINES_SQL = `SELECT ${LINE_COLUMNS} FROM pdf_import_line WHERE user_id = $1 AND pdf_import_id = $2 ORDER BY line_position`;
const MARK_REVIEWED_SQL = `UPDATE pdf_import_line SET reviewed = true WHERE user_id = $1 AND id = $2`;
const FLAG_FOR_REVIEW_SQL = `UPDATE pdf_import_line SET flagged = true, reviewed = false WHERE user_id = $1 AND id = $2`;
const SET_LINE_CATEGORY_SQL = `UPDATE pdf_import_line SET category = $3 WHERE user_id = $1 AND id = $2`;
const CONFIRM_COUNTERPART_SQL = `UPDATE pdf_import_line SET counterpart_account_id = $3, counterpart_status = 'confirmed' WHERE user_id = $1 AND id = $2`;
const INSERT_HISTORY_SQL = `INSERT INTO category_history (user_id, pdf_import_line_id, suggested_category, final_category)
  VALUES ($1, $2, $3, $4)`;
