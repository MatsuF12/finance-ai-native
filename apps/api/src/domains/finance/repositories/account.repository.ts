import { z } from "zod";
import type { Db } from "@/infra/db";
import type { AccountRepository } from "@/domains/finance/ports/account-repository.port";
import { accountRowSchema, type Account, type NewAccount } from "@/domains/finance/types/account.types";

export function createAccountRepository(db: Db, userId: string): AccountRepository {
  return {
    async insert(input: NewAccount): Promise<Account> {
      const rows = await db.query(INSERT_ACCOUNT_SQL, [userId, input.name, input.institution]);
      const [account] = parseAccounts(rows);
      if (account === undefined) throw new Error("INSERT INTO account returned no row");
      return account;
    },
    async list() {
      return parseAccounts(await db.query(LIST_ACCOUNTS_SQL, [userId]));
    },
    async findById(id) {
      const [account] = parseAccounts(await db.query(FIND_ACCOUNT_SQL, [userId, id]));
      return account ?? null;
    },
  };
}

function parseAccounts(rows: Record<string, unknown>[]): Account[] {
  return z.array(accountRowSchema).parse(rows);
}

const ACCOUNT_COLUMNS = `id, name, institution, actual_balance, projected_balance, projected_balance_at, created_at, updated_at`;
const INSERT_ACCOUNT_SQL = `INSERT INTO account (user_id, name, institution) VALUES ($1, $2, $3) RETURNING ${ACCOUNT_COLUMNS}`;
const LIST_ACCOUNTS_SQL = `SELECT ${ACCOUNT_COLUMNS} FROM account WHERE user_id = $1 ORDER BY created_at, id`;
const FIND_ACCOUNT_SQL = `SELECT ${ACCOUNT_COLUMNS} FROM account WHERE user_id = $1 AND id = $2`;
