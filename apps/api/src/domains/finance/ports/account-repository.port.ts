import type { Account, NewAccount } from "@/domains/finance/types/account.types";

export interface AccountRepository {
  insert(input: NewAccount): Promise<Account>;
  // institution null lists every account; otherwise only accounts with that label (FS-49).
  list(institution: string | null): Promise<Account[]>;
  findById(id: string): Promise<Account | null>;
  updateInstitution(id: string, institution: string | null): Promise<Account | null>;
  // Adds a signed amount to the real balance when the movement is dated on or after the anchor cutoff (FS-42, ADR-035).
  adjustActualBalance(id: string, deltaCents: number, postedOn: string): Promise<void>;
  // Stores the projected balance computed by the projection service, with its timestamp (FS-42).
  setProjectedBalance(id: string, projectedCents: number): Promise<void>;
}
