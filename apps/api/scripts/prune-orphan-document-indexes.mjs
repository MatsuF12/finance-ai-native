import { existsSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import * as sqliteVec from "sqlite-vec";
import pg from "pg";

const apply = process.argv.includes("--apply");
const indexPath = process.env.RAG_INDEX_PATH;
const databaseUrl = process.env.DATABASE_URL;

if (!indexPath || !databaseUrl) {
  console.error("Defina RAG_INDEX_PATH e DATABASE_URL.");
  process.exit(1);
}
if (!existsSync(indexPath)) {
  console.error("Índice não encontrado em RAG_INDEX_PATH.");
  process.exit(1);
}

const client = new pg.Client({ connectionString: databaseUrl, ssl: { rejectUnauthorized: false } });
await client.connect();
await client.query("SET SESSION CHARACTERISTICS AS TRANSACTION READ ONLY");
const { rows: imports } = await client.query(
  "SELECT user_id::text AS user_id, id::text AS id FROM pdf_import WHERE status NOT IN ('failed', 'discarded')",
);
await client.end();

const sqlite = new DatabaseSync(indexPath, { allowExtension: true, readOnly: !apply });
sqlite.loadExtension(sqliteVec.getLoadablePath());

const indexed = sqlite
  .prepare("SELECT DISTINCT user_id AS userId, source_id AS sourceId FROM rag_chunks WHERE source = 'document'")
  .all();

const activeByUser = new Map();
for (const row of imports) {
  if (!activeByUser.has(row.user_id)) activeByUser.set(row.user_id, new Set());
  activeByUser.get(row.user_id).add(row.id);
}

const orphans = indexed.filter((row) => !activeByUser.get(row.userId)?.has(row.sourceId));
const perUser = new Map();
for (const orphan of orphans) perUser.set(orphan.userId, (perUser.get(orphan.userId) ?? 0) + 1);

console.log(`modo: ${apply ? "apply" : "dry-run"}`);
console.log(`sourceId de documento indexados: ${indexed.length}`);
console.log(`sourceId órfãos (sem import no banco): ${orphans.length}`);
console.log(`usuários com órfãos: ${perUser.size}`);
[...perUser.values()].forEach((count, index) => {
  console.log(`  usuário ${index + 1}: ${count} sourceId`);
});

if (apply) {
  const remove = sqlite.prepare("DELETE FROM rag_chunks WHERE user_id = ? AND source = 'document' AND source_id = ?");
  sqlite.exec("BEGIN IMMEDIATE");
  try {
    for (const orphan of orphans) remove.run(orphan.userId, orphan.sourceId);
    sqlite.exec("COMMIT");
  } catch (error) {
    sqlite.exec("ROLLBACK");
    throw error;
  }
  console.log(`apagados: ${orphans.length} sourceId`);
}

sqlite.close();
