import type { Result } from "@/shared/types";
import type { AccountRepository } from "@/domains/finance/ports/account-repository.port";
import type { CardRepository } from "@/domains/finance/ports/card-repository.port";
import type { ProjectionService } from "@/domains/finance/services/projection.service";
import type { Card, NewCard } from "@/domains/finance/types/card.types";

export interface CardService {
  create(userId: string, input: NewCard): Promise<Result<Card, "account-not-found">>;
  list(userId: string): Promise<Card[]>;
  getById(userId: string, id: string): Promise<Result<Card, "card-not-found">>;
}

interface CardServiceDeps {
  cardsFor: (userId: string) => CardRepository;
  accountsFor: (userId: string) => AccountRepository;
  projection: ProjectionService;
}

export function createCardService({ cardsFor, accountsFor, projection }: CardServiceDeps): CardService {
  return {
    async create(userId, input) {
      if (input.accountId !== null && (await accountsFor(userId).findById(input.accountId)) === null) {
        return { ok: false, error: "account-not-found" };
      }
      const card = await cardsFor(userId).insert(input);
      if (input.accountId !== null) await projection.refresh(userId, input.accountId);
      return { ok: true, value: card };
    },
    list: (userId) => cardsFor(userId).list(),
    async getById(userId, id) {
      const card = await cardsFor(userId).findById(id);
      if (card === null) return { ok: false, error: "card-not-found" };
      return { ok: true, value: card };
    },
  };
}
