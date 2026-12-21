import type { Result } from "@/shared/types";
import type { AccountRepository } from "@/domains/finance/ports/account-repository.port";
import type { ProjectionBreakdown, ProjectionService } from "@/domains/finance/services/projection.service";
import type { Account, AccountPatch, NewAccount } from "@/domains/finance/types/account.types";

export interface AccountService {
  create(userId: string, input: NewAccount): Promise<Account>;
  list(userId: string, institution: string | null): Promise<Account[]>;
  getById(userId: string, id: string): Promise<Result<Account, "account-not-found">>;
  update(userId: string, id: string, patch: AccountPatch): Promise<Result<Account, "account-not-found">>;
  projectionOf(userId: string, id: string): Promise<Result<ProjectionBreakdown, "account-not-found">>;
}

interface AccountServiceDeps {
  repositoryFor: (userId: string) => AccountRepository;
  projection: ProjectionService;
}

export function createAccountService({ repositoryFor, projection }: AccountServiceDeps): AccountService {
  return {
    create: (userId, input) => repositoryFor(userId).insert(input),
    list: (userId, institution) => repositoryFor(userId).list(institution),
    async getById(userId, id) {
      const account = await repositoryFor(userId).findById(id);
      if (account === null) return { ok: false, error: "account-not-found" };
      return { ok: true, value: account };
    },
    async projectionOf(userId, id) {
      const breakdown = await projection.breakdown(userId, id);
      if (breakdown === null) return { ok: false, error: "account-not-found" };
      return { ok: true, value: breakdown };
    },
    async update(userId, id, patch) {
      const repository = repositoryFor(userId);
      const current = await repository.findById(id);
      if (current === null) return { ok: false, error: "account-not-found" };

      const labelsChanged = patch.name !== undefined || patch.institution !== undefined || patch.type !== undefined;
      if (labelsChanged) {
        const labels = {
          name: patch.name ?? current.name,
          institution: patch.institution === undefined ? current.institution : patch.institution,
          type: patch.type ?? current.type,
        };
        if ((await repository.updateLabels(id, labels)) === null) return { ok: false, error: "account-not-found" };
      }
      if (patch.anchor !== undefined) {
        const realigned = await repository.realign(id, patch.anchor.balanceCents, patch.anchor.cutoffDate);
        if (realigned === null) return { ok: false, error: "account-not-found" };
        await projection.refresh(userId, id);
      }
      const updated = await repository.findById(id);
      if (updated === null) return { ok: false, error: "account-not-found" };
      return { ok: true, value: updated };
    },
  };
}
