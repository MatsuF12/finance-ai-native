import { z } from "zod";
import type { Db } from "@/infra/db";
import type { NewTransferRow, TransferRepository } from "@/domains/finance/ports/transfer-repository.port";
import {
  openLegRowSchema,
  transferRowSchema,
  type OpenLeg,
  type Transfer,
  type TransferType,
} from "@/domains/finance/types/transfer.types";
import { formatCentsToDecimal } from "@/domains/finance/utils/money.util";

export function createTransferRepository(db: Db, userId: string): TransferRepository {
  return {
    async insert(input: NewTransferRow): Promise<Transfer> {
      const [transfer] = parseTransfers(
        await db.query(INSERT_TRANSFER_SQL, [
          userId,
          input.outflowTransactionId,
          input.inflowTransactionId,
          formatCentsToDecimal(input.amountCents),
        ]),
      );
      if (transfer === undefined) throw new Error("INSERT INTO transfer returned no row");
      return transfer;
    },
    async list() {
      return parseTransfers(await db.query(LIST_TRANSFERS_SQL, [userId]));
    },
    async listOpenLegs(): Promise<OpenLeg[]> {
      return z.array(openLegRowSchema).parse(await db.query(LIST_OPEN_LEGS_SQL, [userId]));
    },
    async pair(outflowTransferId, inflowTransferId) {
      // Both rows are locked first, so a concurrent manual marking waits. Nothing is written unless both still qualify.
      const locked = await db.query(LOCK_PENDING_PAIR_SQL, [userId, outflowTransferId, inflowTransferId]);
      if (locked.length !== 2) return false;

      const [removed] = z
        .array(z.object({ inflow_transaction_id: z.uuid() }))
        .parse(await db.query(DELETE_PENDING_INFLOW_SQL, [userId, inflowTransferId]));
      if (removed === undefined) throw new Error("locked pending inflow row was not deleted");

      const matched = await db.query(MATCH_PENDING_OUTFLOW_SQL, [
        userId,
        outflowTransferId,
        removed.inflow_transaction_id,
      ]);
      if (matched.length === 0) throw new Error("locked pending outflow row was not matched");
      return true;
    },
    async classify(id, type: TransferType) {
      const [transfer] = parseTransfers(await db.query(CLASSIFY_SQL, [userId, id, type]));
      return transfer ?? null;
    },
  };
}

function parseTransfers(rows: Record<string, unknown>[]): Transfer[] {
  return z.array(transferRowSchema).parse(rows);
}

const TRANSFER_COLUMNS = `id, outflow_transaction_id, inflow_transaction_id, type, status, classification_origin, amount`;
const INSERT_TRANSFER_SQL = `INSERT INTO transfer (user_id, outflow_transaction_id, inflow_transaction_id, amount) VALUES ($1, $2, $3, $4) RETURNING ${TRANSFER_COLUMNS}`;
const LIST_TRANSFERS_SQL = `SELECT ${TRANSFER_COLUMNS} FROM transfer WHERE user_id = $1 ORDER BY created_at, id`;
const LIST_OPEN_LEGS_SQL = `SELECT tr.id AS transfer_id,
    CASE WHEN tr.outflow_transaction_id IS NOT NULL THEN 'outflow' ELSE 'inflow' END AS side,
    tx.account_id,
    to_char(tx.purchase_date, 'YYYY-MM-DD') AS purchase_date,
    tx.amount
  FROM transfer tr
  JOIN "transaction" tx ON tx.id = COALESCE(tr.outflow_transaction_id, tr.inflow_transaction_id)
  WHERE tr.user_id = $1 AND tr.status = 'pending' AND tr.classification_origin = 'pending'
  ORDER BY tx.purchase_date, tr.id`;
const LOCK_PENDING_PAIR_SQL = `SELECT id FROM transfer
  WHERE user_id = $1 AND id IN ($2, $3) AND status = 'pending' AND classification_origin = 'pending'
  FOR UPDATE`;
// Only a pending, unclassified inflow-only row can be removed, so a matched pair is never deleted.
const DELETE_PENDING_INFLOW_SQL = `DELETE FROM transfer
  WHERE user_id = $1 AND id = $2 AND outflow_transaction_id IS NULL
    AND status = 'pending' AND classification_origin = 'pending'
  RETURNING inflow_transaction_id`;
const MATCH_PENDING_OUTFLOW_SQL = `UPDATE transfer
  SET inflow_transaction_id = $3, type = 'internal', status = 'matched', classification_origin = 'inferred', updated_at = now()
  WHERE user_id = $1 AND id = $2 AND inflow_transaction_id IS NULL
    AND status = 'pending' AND classification_origin = 'pending'
  RETURNING id`;
const CLASSIFY_SQL = `UPDATE transfer
  SET type = $3, classification_origin = 'manual', status = 'confirmed', updated_at = now()
  WHERE user_id = $1 AND id = $2
  RETURNING ${TRANSFER_COLUMNS}`;
