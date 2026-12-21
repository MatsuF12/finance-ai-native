import type { Account, NewAccount } from "@/domains/finance/types/account.types";

export interface AccountLabels {
  name: string;
  institution: string | null;
  type: Account["type"];
}

export interface AccountRepository {
  insert(input: NewAccount): Promise<Account>;
  list(institution: string | null): Promise<Account[]>;
  findById(id: string): Promise<Account | null>;
  updateLabels(id: string, labels: AccountLabels): Promise<Account | null>;
  realign(id: string, anchorCents: number, cutoffDate: string): Promise<Account | null>;
  adjustActualBalance(id: string, deltaCents: number, postedOn: string): Promise<void>;
  setProjectedBalance(id: string, projectedCents: number): Promise<void>;
}
