import type { Result } from "@/shared/types";
import type { AccountRepository } from "@/domains/finance/ports/account-repository.port";
import type { CardRepository } from "@/domains/finance/ports/card-repository.port";
import type { Card, NewCard } from "@/domains/finance/types/card.types";

export interface CardService {
  create(userId: string, input: NewCard): Promise<Result<Card, "account-not-found">>;
  list(userId: string): Promise<Card[]>;
  getById(userId: string, id: string): Promise<Result<Card, "card-not-found">>;
}

interface CardServiceDeps {
  cardsFor: (userId: string) => CardRepository;
  accountsFor: (userId: string) => AccountRepository;
}

export function createCardService({ cardsFor, accountsFor }: CardServiceDeps): CardService {
  return {
    async create(userId, input) {
      if (input.accountId !== null && (await accountsFor(userId).findById(input.accountId)) === null) {
        return { ok: false, error: "account-not-found" };
      }
      return { ok: true, value: await cardsFor(userId).insert(input) };
    },
    list: (userId) => cardsFor(userId).list(),
    async getById(userId, id) {
      const card = await cardsFor(userId).findById(id);
      if (card === null) return { ok: false, error: "card-not-found" };
      return { ok: true, value: card };
    },
  };
}
