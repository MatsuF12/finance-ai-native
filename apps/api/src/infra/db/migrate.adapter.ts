import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import type { Db } from "@/infra/db/db.port";

export async function migrate(db: Db): Promise<void> {
  await db.exec(CREATE_LEDGER_SQL);
  const applied = new Set(await listAppliedNames(db));

  for (const name of await listMigrationFiles()) {
    if (applied.has(name)) continue;

    await db.exec(await readFile(join(MIGRATIONS_DIR, name), "utf8"));
    await db.query(RECORD_MIGRATION_SQL, [name]);
  }
}

async function listAppliedNames(db: Db): Promise<string[]> {
  const rows = await db.query(LIST_APPLIED_SQL);
  return z
    .array(z.object({ name: z.string() }))
    .parse(rows)
    .map((row) => row.name);
}

async function listMigrationFiles(): Promise<string[]> {
  const files = await readdir(MIGRATIONS_DIR);
  return files.filter((file) => file.endsWith(".sql")).sort();
}

const MIGRATIONS_DIR = fileURLToPath(new URL("../../../db/migrations", import.meta.url));

const CREATE_LEDGER_SQL = `CREATE TABLE IF NOT EXISTS schema_migrations (
  name text PRIMARY KEY,
  applied_at timestamptz NOT NULL DEFAULT now()
)`;
const LIST_APPLIED_SQL = `SELECT name FROM schema_migrations`;
const RECORD_MIGRATION_SQL = `INSERT INTO schema_migrations (name) VALUES ($1)`;
