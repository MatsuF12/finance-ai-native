import { PGlite, type Transaction } from "@electric-sql/pglite";
import type { Db } from "@/infra/db/db.port";

export interface PgliteDb extends Db {
  close(): Promise<void>;
}

export function createPgliteDb(): PgliteDb {
  const pglite = new PGlite();

  return {
    query: (sql, params) => queryRows(pglite, sql, params),
    async exec(sql) {
      await pglite.exec(sql);
    },
    withTransaction: (work) => pglite.transaction((tx) => work(transactionDb(tx))),
    close: () => pglite.close(),
  };
}

function transactionDb(tx: Transaction): Db {
  return {
    query: (sql, params) => queryRows(tx, sql, params),
    async exec(sql) {
      await tx.exec(sql);
    },
    withTransaction: (work) => work(transactionDb(tx)),
  };
}

async function queryRows(
  runner: Pick<Transaction, "query">,
  sql: string,
  params: readonly unknown[] = [],
): Promise<Record<string, unknown>[]> {
  const result = await runner.query<Record<string, unknown>>(sql, [...params]);
  return result.rows;
}
