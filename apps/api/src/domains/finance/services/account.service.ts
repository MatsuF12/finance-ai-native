import type { Result } from "@/shared/types";
import type { AccountRepository } from "@/domains/finance/ports/account-repository.port";
import type { Account, NewAccount } from "@/domains/finance/types/account.types";

export interface AccountService {
  create(userId: string, input: NewAccount): Promise<Account>;
  list(userId: string, institution: string | null): Promise<Account[]>;
  getById(userId: string, id: string): Promise<Result<Account, "account-not-found">>;
  updateInstitution(
    userId: string,
    id: string,
    institution: string | null,
  ): Promise<Result<Account, "account-not-found">>;
}

export function createAccountService(repositoryFor: (userId: string) => AccountRepository): AccountService {
  return {
    create: (userId, input) => repositoryFor(userId).insert(input),
    list: (userId, institution) => repositoryFor(userId).list(institution),
    async getById(userId, id) {
      const account = await repositoryFor(userId).findById(id);
      if (account === null) return { ok: false, error: "account-not-found" };
      return { ok: true, value: account };
    },
    async updateInstitution(userId, id, institution) {
      const account = await repositoryFor(userId).updateInstitution(id, institution);
      if (account === null) return { ok: false, error: "account-not-found" };
      return { ok: true, value: account };
    },
  };
}
