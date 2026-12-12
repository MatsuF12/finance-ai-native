import type { Account, NewAccount } from "@/domains/finance/types/account.types";

export interface AccountRepository {
  insert(input: NewAccount): Promise<Account>;
  list(): Promise<Account[]>;
  findById(id: string): Promise<Account | null>;
}
