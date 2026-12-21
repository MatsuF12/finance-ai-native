import type { Clock, Result } from "@/shared/types";
import type { AccountRepository } from "@/domains/finance/ports/account-repository.port";
import type { CardRepository } from "@/domains/finance/ports/card-repository.port";
import type { InstallmentRepository } from "@/domains/finance/ports/installment-repository.port";
import type { TransactionRepository } from "@/domains/finance/ports/transaction-repository.port";
import { createCardDebtReader, type ProjectionService } from "@/domains/finance/services/projection.service";
import type { Card, CardPatch, NewCard } from "@/domains/finance/types/card.types";

export interface CardDetail {
  card: Card;
  projectedCents: number;
}

export interface CardService {
  create(userId: string, input: NewCard): Promise<Result<Card, "account-not-found">>;
  list(userId: string): Promise<Card[]>;
  getById(userId: string, id: string): Promise<Result<Card, "card-not-found">>;
  getDetail(userId: string, id: string): Promise<Result<CardDetail, "card-not-found">>;
  update(userId: string, id: string, patch: CardPatch): Promise<Result<Card, CardUpdateError>>;
}

type CardUpdateError = "card-not-found" | "account-not-found";

interface CardServiceDeps {
  cardsFor: (userId: string) => CardRepository;
  accountsFor: (userId: string) => AccountRepository;
  transactionsFor: (userId: string) => TransactionRepository;
  installmentsFor: (userId: string) => InstallmentRepository;
  projection: ProjectionService;
  clock: Clock;
}

export function createCardService({
  cardsFor,
  accountsFor,
  transactionsFor,
  installmentsFor,
  projection,
  clock,
}: CardServiceDeps): CardService {
  const cardDebtOf = createCardDebtReader({ transactionsFor, installmentsFor });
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
    async getDetail(userId, id) {
      const card = await cardsFor(userId).findById(id);
      if (card === null) return { ok: false, error: "card-not-found" };
      return { ok: true, value: { card, projectedCents: await cardDebtOf(userId, card, clock.today()) } };
    },
    async update(userId, id, patch) {
      const current = await cardsFor(userId).findById(id);
      if (current === null) return { ok: false, error: "card-not-found" };
      const nextAccountId = patch.accountId ?? null;
      if (nextAccountId !== null && (await accountsFor(userId).findById(nextAccountId)) === null) {
        return { ok: false, error: "account-not-found" };
      }
      const updated = await cardsFor(userId).update(id, mergeCard(current, patch));
      if (updated === null) return { ok: false, error: "card-not-found" };
      for (const accountId of distinctAccounts([current.accountId, updated.accountId])) {
        await projection.refresh(userId, accountId);
      }
      return { ok: true, value: updated };
    },
  };
}

export function mergeCard(card: Card, patch: CardPatch): NewCard {
  return {
    name: pick(patch.name, card.name),
    issuer: pick(patch.issuer, card.issuer),
    brand: pick(patch.brand, card.brand),
    closingDay: pick(patch.closingDay, card.closingDay),
    dueDay: pick(patch.dueDay, card.dueDay),
    paymentDay: pick(patch.paymentDay, card.paymentDay),
    actualLimitCents: pick(patch.actualLimitCents, card.actualLimitCents),
    configuredLimitCents: pick(patch.configuredLimitCents, card.configuredLimitCents),
    accountId: pick(patch.accountId, card.accountId),
  };
}

function pick<T>(value: T | undefined, fallback: T): T {
  return value === undefined ? fallback : value;
}

function distinctAccounts(accountIds: (string | null)[]): string[] {
  return [...new Set(accountIds.filter((accountId): accountId is string => accountId !== null))];
}
