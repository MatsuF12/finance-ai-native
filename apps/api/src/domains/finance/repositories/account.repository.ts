import { z } from "zod";
import type { Db } from "@/infra/db";
import type { AccountRepository } from "@/domains/finance/ports/account-repository.port";
import { accountRowSchema, type Account, type NewAccount } from "@/domains/finance/types/account.types";
import { formatCentsToDecimal } from "@/domains/finance/utils/money.util";

export function createAccountRepository(db: Db, userId: string): AccountRepository {
  return {
    async insert(input: NewAccount): Promise<Account> {
      const rows = await db.query(INSERT_ACCOUNT_SQL, [
        userId,
        input.name,
        input.institution,
        input.type,
        formatCentsToDecimal(input.anchorBalanceCents),
        input.anchorCutoffDate,
      ]);
      const [account] = parseAccounts(rows);
      if (account === undefined) throw new Error("INSERT INTO account returned no row");
      return account;
    },
    async list(institution) {
      return parseAccounts(await db.query(LIST_ACCOUNTS_SQL, [userId, institution]));
    },
    async findById(id) {
      const [account] = parseAccounts(await db.query(FIND_ACCOUNT_SQL, [userId, id]));
      return account ?? null;
    },
    async updateLabels(id, labels) {
      const [account] = parseAccounts(
        await db.query(UPDATE_LABELS_SQL, [userId, id, labels.name, labels.institution, labels.type]),
      );
      return account ?? null;
    },
    async realign(id, anchorCents, cutoffDate) {
      const [account] = parseAccounts(
        await db.query(REALIGN_SQL, [userId, id, formatCentsToDecimal(anchorCents), cutoffDate]),
      );
      return account ?? null;
    },
    async adjustActualBalance(id, deltaCents, postedOn) {
      await db.query(ADJUST_ACTUAL_BALANCE_SQL, [userId, id, formatCentsToDecimal(deltaCents), postedOn]);
    },
    async setProjectedBalance(id, projectedCents) {
      await db.query(SET_PROJECTED_BALANCE_SQL, [userId, id, formatCentsToDecimal(projectedCents)]);
    },
  };
}

function parseAccounts(rows: Record<string, unknown>[]): Account[] {
  return z.array(accountRowSchema).parse(rows);
}

const ACCOUNT_COLUMNS = `id, name, institution, type, anchor_balance,
  to_char(anchor_cutoff_date, 'YYYY-MM-DD') AS anchor_cutoff_date,
  actual_balance, projected_balance, projected_balance_at, created_at, updated_at`;
const INSERT_ACCOUNT_SQL = `INSERT INTO account (user_id, name, institution, type, anchor_balance, anchor_cutoff_date, actual_balance, projected_balance, projected_balance_at)
  VALUES ($1, $2, $3, $4, $5::numeric(14,2), $6::date, $5::numeric(14,2), $5::numeric(14,2), now())
  RETURNING ${ACCOUNT_COLUMNS}`;
const LIST_ACCOUNTS_SQL = `SELECT ${ACCOUNT_COLUMNS} FROM account WHERE user_id = $1 AND ($2::text IS NULL OR institution = $2) ORDER BY created_at, id`;
const FIND_ACCOUNT_SQL = `SELECT ${ACCOUNT_COLUMNS} FROM account WHERE user_id = $1 AND id = $2`;
const UPDATE_LABELS_SQL = `UPDATE account SET name = $3, institution = $4, type = $5, updated_at = now()
  WHERE user_id = $1 AND id = $2 RETURNING ${ACCOUNT_COLUMNS}`;
const REALIGN_SQL = `UPDATE account SET anchor_balance = $3::numeric(14,2), anchor_cutoff_date = $4::date,
    actual_balance = $3::numeric(14,2) + COALESCE((
      SELECT SUM(t.amount) FROM "transaction" t
      WHERE t.user_id = account.user_id AND t.account_id = account.id AND t.purchase_date >= $4::date
    ), 0),
    updated_at = now()
  WHERE user_id = $1 AND id = $2 RETURNING ${ACCOUNT_COLUMNS}`;
const ADJUST_ACTUAL_BALANCE_SQL = `UPDATE account SET actual_balance = actual_balance + $3::numeric(14,2), updated_at = now()
  WHERE user_id = $1 AND id = $2 AND ($4::date >= anchor_cutoff_date OR anchor_cutoff_date IS NULL)`;
const SET_PROJECTED_BALANCE_SQL = `UPDATE account SET projected_balance = $3::numeric(14,2), projected_balance_at = now()
  WHERE user_id = $1 AND id = $2`;
