import type { JWTVerifyGetKey } from "jose";
import type { Db } from "@/infra/db";
import type { ObjectStorage, Perf } from "@/shared/types";

export function measureDb(db: Db, perf: Perf): Db {
  if (!perf.enabled) return db;
  return {
    query: (sql, params) => perf.measure("db", () => db.query(sql, params)),
    exec: (sql) => perf.measure("db", () => db.exec(sql)),
    withTransaction: (work) => db.withTransaction((tx) => work(measureDb(tx, perf))),
  };
}

export function measureStorage(storage: ObjectStorage, perf: Perf): ObjectStorage {
  if (!perf.enabled) return storage;
  return {
    put: (key, body, contentType) => perf.measure("storage", () => storage.put(key, body, contentType)),
    get: (key) => perf.measure("storage", () => storage.get(key)),
    delete: (key) => perf.measure("storage", () => storage.delete(key)),
  };
}

export function measureKeys(keys: JWTVerifyGetKey, perf: Perf): JWTVerifyGetKey {
  if (!perf.enabled) return keys;
  return (protectedHeader, token) => perf.measure("jwks", async () => keys(protectedHeader, token));
}
