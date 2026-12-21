import type { Clock } from "@/shared/types";
import type { AccountRepository } from "@/domains/finance/ports/account-repository.port";
import type { CardRepository } from "@/domains/finance/ports/card-repository.port";
import type { InstallmentRepository } from "@/domains/finance/ports/installment-repository.port";
import type { TransactionRepository } from "@/domains/finance/ports/transaction-repository.port";
import type { Card } from "@/domains/finance/types/card.types";
import { statementPeriodFor } from "@/domains/finance/utils/statement-cycle.util";

export interface ProjectionService {
  refresh(userId: string, accountId: string): Promise<void>;
  breakdown(userId: string, accountId: string): Promise<ProjectionBreakdown | null>;
}

export interface ProjectionBreakdown {
  realCents: number;
  cards: { cardId: string; name: string; debtCents: number }[];
  projectedCents: number;
}

export type CardDebtReader = (userId: string, card: Card, today: string) => Promise<number>;

interface ProjectionServiceDeps {
  accountsFor: (userId: string) => AccountRepository;
  cardsFor: (userId: string) => CardRepository;
  transactionsFor: (userId: string) => TransactionRepository;
  installmentsFor: (userId: string) => InstallmentRepository;
  clock: Clock;
}

export function createProjectionService({
  accountsFor,
  cardsFor,
  transactionsFor,
  installmentsFor,
  clock,
}: ProjectionServiceDeps): ProjectionService {
  const cardDebtOf = createCardDebtReader({ transactionsFor, installmentsFor });
  return {
    async refresh(userId, accountId) {
      const accounts = accountsFor(userId);
      const account = await accounts.findById(accountId);
      if (account === null) return;

      let projectedCents = account.actualBalanceCents;
      for (const card of await cardsFor(userId).listByAccount(accountId)) {
        projectedCents += await cardDebtOf(userId, card, clock.today());
      }
      await accounts.setProjectedBalance(accountId, projectedCents);
    },
    async breakdown(userId, accountId) {
      const account = await accountsFor(userId).findById(accountId);
      if (account === null) return null;
      const today = clock.today();
      const cards = await cardsFor(userId).listByAccount(accountId);
      const cardDebts = await Promise.all(cards.map((card) => cardDebtOf(userId, card, today)));
      const cardsCents = cardDebts.reduce((total, debt) => total + debt, 0);
      return {
        realCents: account.actualBalanceCents,
        cards: cards.map((card, index) => ({ cardId: card.id, name: card.name, debtCents: cardDebts[index] ?? 0 })),
        projectedCents: account.actualBalanceCents + cardsCents,
      };
    },
  };
}

export function createCardDebtReader({
  transactionsFor,
  installmentsFor,
}: Pick<ProjectionServiceDeps, "transactionsFor" | "installmentsFor">): CardDebtReader {
  return async (userId, card, today) => {
    const cutoff = statementPeriodFor(today, card.closingDay);
    const purchases = await transactionsFor(userId).sumUnpaidCardCycles(card.id, cutoff);
    const installments = await installmentsFor(userId).listPlannedByCard(card.id);
    const pending = installments
      .filter((installment) => statementPeriodFor(installment.plannedDate, card.closingDay) <= cutoff)
      .reduce((total, installment) => total + installment.amountCents, 0);
    return purchases + pending;
  };
}
