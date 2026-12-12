import pg from "pg";
import type { Db } from "@/infra/db/db.port";

export function createPgDb(connectionString: string): Db {
  const pool = new pg.Pool({ connectionString });

  return {
    async query(sql, params = []) {
      const result = await pool.query<Record<string, unknown>>(sql, [...params]);
      return result.rows;
    },
    async exec(sql) {
      await pool.query(sql);
    },
  };
}
