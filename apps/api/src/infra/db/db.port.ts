export interface Db {
  query(sql: string, params?: readonly unknown[]): Promise<Record<string, unknown>[]>;
  exec(sql: string): Promise<void>;
  withTransaction<T>(work: (tx: Db) => Promise<T>): Promise<T>;
}
