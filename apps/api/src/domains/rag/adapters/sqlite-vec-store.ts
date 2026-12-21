import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync, type StatementSync } from "node:sqlite";
import * as sqliteVec from "sqlite-vec";
import { z } from "zod";
import type { ChunkRecord, SearchHit, SearchQuery, VectorStorePort } from "@/domains/rag/ports/vector-store.port";
import {
  parseTenantScope,
  RAG_SOURCE_KINDS,
  type RagError,
  type RagSourceKind,
  type TenantScope,
} from "@/domains/rag/rag.types";
import type { Result } from "@/shared/types";

export interface SqliteVecStoreOptions {
  path: string;
  model: string;
  dimensions: number;
}

export type SqliteVecStore = VectorStorePort & { close(): void };

const storeOptionsSchema = z.object({
  path: z.string().min(1),
  model: z.string().min(1),
  dimensions: z.number().int().positive(),
});

const searchRowSchema = z.object({
  source: z.enum(RAG_SOURCE_KINDS),
  source_id: z.string(),
  chunk_index: z.number().int(),
  body: z.string(),
  distance: z.number(),
});

export function openSqliteVecStore(options: SqliteVecStoreOptions): Result<SqliteVecStore, RagError> {
  const parsed = storeOptionsSchema.safeParse(options);
  if (!parsed.success) {
    return { ok: false, error: { code: "invalid-input", message: "Configuração do índice vetorial inválida." } };
  }

  const config = parsed.data;
  let db: DatabaseSync;
  try {
    db = openDatabase(config.path, config.dimensions);
  } catch {
    return storeFailure();
  }

  const mismatch = checkMeta(db, config.model, config.dimensions);
  if (mismatch) {
    db.close();
    return mismatch;
  }

  return { ok: true, value: createStore(db, config.dimensions) };
}

function openDatabase(path: string, dimensions: number): DatabaseSync {
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path, { allowExtension: true });
  db.loadExtension(sqliteVec.getLoadablePath());
  db.exec(`
    CREATE TABLE IF NOT EXISTS rag_index_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE VIRTUAL TABLE IF NOT EXISTS rag_chunks USING vec0(
      user_id TEXT PARTITION KEY,
      source TEXT,
      source_id TEXT,
      +chunk_index INTEGER,
      +body TEXT,
      embedding FLOAT[${dimensions}] distance_metric=cosine
    );
  `);
  return db;
}

function checkMeta(db: DatabaseSync, model: string, dimensions: number): Result<never, RagError> | null {
  const meta = new Map(
    db
      .prepare("SELECT key, value FROM rag_index_meta")
      .all()
      .map((row) => [String(row.key), String(row.value)]),
  );
  if (meta.size === 0) {
    const insert = db.prepare("INSERT INTO rag_index_meta (key, value) VALUES (?, ?)");
    insert.run("model", model);
    insert.run("dimensions", String(dimensions));
    return null;
  }
  if (meta.get("model") !== model || meta.get("dimensions") !== String(dimensions)) {
    return {
      ok: false,
      error: { code: "index-mismatch", message: "O índice foi criado com outro modelo ou dimensão de embedding." },
    };
  }
  return null;
}

function createStore(db: DatabaseSync, dimensions: number): SqliteVecStore {
  return {
    async upsertChunks(scope, source, items) {
      const parsed = parseTenantScope(scope);
      if (!parsed.ok) return parsed;
      if (items.some((item) => item.vector.length !== dimensions)) return dimensionMismatch();

      return inTransaction(db, () => {
        const insert = db.prepare(
          "INSERT INTO rag_chunks (user_id, source, source_id, chunk_index, body, embedding) VALUES (?, ?, ?, ?, ?, ?)",
        );
        for (const item of items) insertChunk(insert, scope, source, item);
      });
    },

    async deleteBySource(scope, source, sourceId) {
      const parsed = parseTenantScope(scope);
      if (!parsed.ok) return parsed;

      return inTransaction(db, () => deleteRows(db, scope, source, sourceId));
    },

    async replaceBySource(scope, source, sourceId, items) {
      const parsed = parseTenantScope(scope);
      if (!parsed.ok) return parsed;
      if (items.some((item) => item.vector.length !== dimensions)) return dimensionMismatch();

      return inTransaction(db, () => {
        deleteRows(db, scope, source, sourceId);
        const insert = db.prepare(
          "INSERT INTO rag_chunks (user_id, source, source_id, chunk_index, body, embedding) VALUES (?, ?, ?, ?, ?, ?)",
        );
        for (const item of items) insertChunk(insert, scope, source, item);
      });
    },

    async search(scope, query) {
      const parsed = parseTenantScope(scope);
      if (!parsed.ok) return parsed;
      if (query.vector.length !== dimensions) return dimensionMismatch();
      return runSearch(db, scope, query);
    },

    close() {
      db.close();
    },
  };
}

function insertChunk(insert: StatementSync, scope: TenantScope, source: RagSourceKind, item: ChunkRecord): void {
  insert.run(scope.userId, source, item.sourceId, BigInt(item.index), item.text, new Float32Array(item.vector));
}

function deleteRows(db: DatabaseSync, scope: TenantScope, source: RagSourceKind, sourceId: string): void {
  db.prepare("DELETE FROM rag_chunks WHERE user_id = ? AND source = ? AND source_id = ?").run(
    scope.userId,
    source,
    sourceId,
  );
}

function runSearch(db: DatabaseSync, scope: TenantScope, query: SearchQuery): Result<SearchHit[], RagError> {
  const sources = query.sources ?? [];
  const sourceFilter = sources.length > 0 ? ` AND source IN (${sources.map(() => "?").join(", ")})` : "";

  let rows: Record<string, unknown>[];
  try {
    rows = db
      .prepare(
        `SELECT source, source_id, chunk_index, body, distance FROM rag_chunks
         WHERE embedding MATCH ? AND k = ? AND user_id = ?${sourceFilter}
         ORDER BY distance`,
      )
      .all(new Float32Array(query.vector), BigInt(query.limit), scope.userId, ...sources) as Record<string, unknown>[];
  } catch {
    return storeFailure();
  }

  const hits: SearchHit[] = [];
  for (const row of rows) {
    const parsed = searchRowSchema.safeParse(row);
    if (!parsed.success) return storeFailure();
    hits.push({
      source: parsed.data.source,
      sourceId: parsed.data.source_id,
      index: parsed.data.chunk_index,
      text: parsed.data.body,
      distance: parsed.data.distance,
    });
  }
  return { ok: true, value: hits };
}

function inTransaction(db: DatabaseSync, write: () => void): Result<void, RagError> {
  try {
    db.exec("BEGIN IMMEDIATE");
    write();
    db.exec("COMMIT");
    return { ok: true, value: undefined };
  } catch {
    db.exec("ROLLBACK");
    return storeFailure();
  }
}

function dimensionMismatch(): Result<never, RagError> {
  return {
    ok: false,
    error: { code: "embedding-dimension-mismatch", message: "Dimensão do embedding não confere com o índice." },
  };
}

function storeFailure(): Result<never, RagError> {
  return { ok: false, error: { code: "store-failure", message: "Falha ao acessar o índice vetorial." } };
}
