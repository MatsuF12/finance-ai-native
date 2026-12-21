import type { Clock, Result } from "@/shared/types";
import type { CardRepository } from "@/domains/finance/ports/card-repository.port";
import type { StatementRepository } from "@/domains/finance/ports/statement-repository.port";
import type { TransactionRepository } from "@/domains/finance/ports/transaction-repository.port";
import type { CardStatement } from "@/domains/finance/types/card-statement.types";
import type { Transaction } from "@/domains/finance/types/transaction.types";
import { buildCardStatement, sortNewestFirst } from "@/domains/finance/utils/card-statement.util";
import { statementPeriodFor } from "@/domains/finance/utils/statement-cycle.util";

export interface CardStatementDetail {
  statement: CardStatement;
  purchases: Transaction[];
}

export interface CardStatementService {
  list(userId: string, cardId: string): Promise<Result<CardStatement[], "card-not-found">>;
  detail(
    userId: string,
    cardId: string,
    periodStart: string,
  ): Promise<Result<CardStatementDetail, "card-not-found" | "statement-not-found">>;
}

interface CardStatementServiceDeps {
  cardsFor: (userId: string) => CardRepository;
  statementsFor: (userId: string) => StatementRepository;
  transactionsFor: (userId: string) => TransactionRepository;
  clock: Clock;
}

export function createCardStatementService({
  cardsFor,
  statementsFor,
  transactionsFor,
  clock,
}: CardStatementServiceDeps): CardStatementService {
  return {
    async list(userId, cardId) {
      const card = await cardsFor(userId).findById(cardId);
      if (card === null) return { ok: false, error: "card-not-found" };
      const statements = await statementsOf(userId, cardId, card.closingDay, card.dueDay, clock.today());
      return { ok: true, value: statements };
    },
    async detail(userId, cardId, periodStart) {
      const card = await cardsFor(userId).findById(cardId);
      if (card === null) return { ok: false, error: "card-not-found" };
      const statements = await statementsOf(userId, cardId, card.closingDay, card.dueDay, clock.today());
      const statement = statements.find((item) => item.periodStart === periodStart);
      if (statement === undefined) return { ok: false, error: "statement-not-found" };
      const purchases = await transactionsFor(userId).listCardCycle(cardId, periodStart);
      return { ok: true, value: { statement, purchases } };
    },
  };

  async function statementsOf(
    userId: string,
    cardId: string,
    closingDay: number,
    dueDay: number,
    today: string,
  ): Promise<CardStatement[]> {
    const rows = await statementsFor(userId).listCycles(cardId, statementPeriodFor(today, closingDay));
    return sortNewestFirst(rows.map((row) => buildCardStatement(row, closingDay, dueDay, today)));
  }
}
