import pg from "pg";
import type { Db } from "@/infra/db/db.port";

export function createPgDb(connectionString: string): Db {
  const pool = new pg.Pool({
    connectionString,
    ssl: { rejectUnauthorized: false },
    statement_timeout: STATEMENT_TIMEOUT_MS,
    connectionTimeoutMillis: CONNECTION_TIMEOUT_MS,
  });

  return {
    query: (sql, params) => queryRows(pool, sql, params),
    async exec(sql) {
      await pool.query(sql);
    },
    async withTransaction(work) {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const result = await work(clientDb(client));
        await client.query("COMMIT");
        return result;
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally {
        client.release();
      }
    },
  };
}

function clientDb(client: pg.PoolClient): Db {
  return {
    query: (sql, params) => queryRows(client, sql, params),
    async exec(sql) {
      await client.query(sql);
    },
    withTransaction: (work) => work(clientDb(client)),
  };
}

async function queryRows(
  runner: pg.Pool | pg.PoolClient,
  sql: string,
  params: readonly unknown[] = [],
): Promise<Record<string, unknown>[]> {
  const result = await runner.query<Record<string, unknown>>(sql, [...params]);
  return result.rows;
}

const STATEMENT_TIMEOUT_MS = 15_000;
const CONNECTION_TIMEOUT_MS = 5_000;
