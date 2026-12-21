import type { Db } from "@/infra/db";

export interface FailureLimiter {
  isBlocked(key: string): Promise<boolean>;
  recordFailure(key: string): Promise<void>;
}

export interface FailureLimitOptions {
  maxFailures: number;
  windowSeconds: number;
}

export function createPgFailureLimiter(db: Db, { maxFailures, windowSeconds }: FailureLimitOptions): FailureLimiter {
  return {
    async isBlocked(key) {
      const rows = await db.query(READ_SQL, [key, windowSeconds]);
      const failures = rows[0]?.failures;
      return failures !== undefined && Number(failures) >= maxFailures;
    },
    async recordFailure(key) {
      await db.query(RECORD_SQL, [key, windowSeconds]);
    },
  };
}

const READ_SQL = `SELECT failures FROM auth_failure
  WHERE key = $1 AND window_start > now() - ($2::int * interval '1 second')`;

const RECORD_SQL = `INSERT INTO auth_failure (key, window_start, failures) VALUES ($1, now(), 1)
  ON CONFLICT (key) DO UPDATE SET
    window_start = CASE WHEN auth_failure.window_start > now() - ($2::int * interval '1 second')
      THEN auth_failure.window_start ELSE now() END,
    failures = CASE WHEN auth_failure.window_start > now() - ($2::int * interval '1 second')
      THEN auth_failure.failures + 1 ELSE 1 END`;
