import type { UserIdentity } from "@/domains/auth/types/user.types";

export interface UserRepository {
  upsert(identity: UserIdentity): Promise<void>;
}
