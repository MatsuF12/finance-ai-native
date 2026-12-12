import type { Db } from "@/infra/db";
import type { UserRepository } from "@/domains/auth/ports/user-repository.port";

export function createUserRepository(db: Db): UserRepository {
  return {
    async upsert({ id, email }) {
      await db.query(UPSERT_USER_SQL, [id, email]);
    },
  };
}

// shortcut: name copies the e-mail until a profile exists; e-mail changes in Supabase are not synced.
const UPSERT_USER_SQL = `INSERT INTO "user" (id, email, name) VALUES ($1, $2, $2) ON CONFLICT (id) DO NOTHING`;
