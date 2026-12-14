export interface Db {
  query(sql: string, params?: readonly unknown[]): Promise<Record<string, unknown>[]>;
  exec(sql: string): Promise<void>;
  // Commits when `work` resolves and rolls back when it throws. Inside `work`, the Db is the transaction.
  withTransaction<T>(work: (tx: Db) => Promise<T>): Promise<T>;
}
