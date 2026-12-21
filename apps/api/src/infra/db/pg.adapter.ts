import pg from "pg";
import type { Db } from "@/infra/db/db.port";

export function createPgDb(connectionString: string): Db {
  const pool = createPgPool(connectionString);

  return {
    query: (sql, params) => queryRows(pool, sql, params),
    async exec(sql) {
      await pool.query(sql);
    },
    async withTransaction(work) {
      const client = await pool.connect();
      // Queda com a transação aberta: a query em curso rejeita pelo caminho normal; este listener evita derrubar o processo.
      client.on("error", logPoolError);
      try {
        await client.query("BEGIN");
        const result = await work(clientDb(client));
        await client.query("COMMIT");
        return result;
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally {
        client.removeListener("error", logPoolError);
        client.release();
      }
    },
  };
}

export function createPgPool(connectionString: string): pg.Pool {
  const pool = new pg.Pool({
    connectionString,
    ssl: { rejectUnauthorized: false },
    statement_timeout: STATEMENT_TIMEOUT_MS,
    connectionTimeoutMillis: CONNECTION_TIMEOUT_MS,
    // Ociosa por mais de 10 s: o pool fecha antes que o servidor ou balanceador derrubem o socket.
    idleTimeoutMillis: IDLE_TIMEOUT_MS,
    // Keepalive do TCP evita que socket parado vire ETIMEDOUT na próxima query.
    keepAlive: true,
    keepAliveInitialDelayMillis: KEEPALIVE_DELAY_MS,
  });
  // Erro em conexão ociosa cai aqui; sem listener o EventEmitter derruba o processo.
  pool.on("error", logPoolError);
  return pool;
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

// Só o código do erro: a mensagem e a string de conexão não saem no log.
function logPoolError(error: Error): void {
  const code = "code" in error ? String(error.code) : error.name;
  console.error(JSON.stringify({ message: "postgres connection error", code }));
}

const STATEMENT_TIMEOUT_MS = 15_000;
const CONNECTION_TIMEOUT_MS = 5_000;
const IDLE_TIMEOUT_MS = 10_000;
const KEEPALIVE_DELAY_MS = 10_000;
