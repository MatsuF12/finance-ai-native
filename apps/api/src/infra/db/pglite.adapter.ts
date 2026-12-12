import { PGlite } from "@electric-sql/pglite";
import type { Db } from "@/infra/db/db.port";

export interface PgliteDb extends Db {
  close(): Promise<void>;
}

export function createPgliteDb(): PgliteDb {
  const pglite = new PGlite();

  return {
    async query(sql, params = []) {
      const result = await pglite.query<Record<string, unknown>>(sql, [...params]);
      return result.rows;
    },
    async exec(sql) {
      await pglite.exec(sql);
    },
    close: () => pglite.close(),
  };
}
