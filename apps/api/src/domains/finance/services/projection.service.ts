import type { Clock } from "@/shared/types";
import type { AccountRepository } from "@/domains/finance/ports/account-repository.port";
import type { CardRepository } from "@/domains/finance/ports/card-repository.port";
import type { InstallmentRepository } from "@/domains/finance/ports/installment-repository.port";
import type { TransactionRepository } from "@/domains/finance/ports/transaction-repository.port";
import type { Card } from "@/domains/finance/types/card.types";
import { statementPeriodFor } from "@/domains/finance/utils/statement-cycle.util";

export interface ProjectionService {
  // Recomputes and stores the projected balance of one account, with its timestamp (FS-42, FS-45).
  refresh(userId: string, accountId: string): Promise<void>;
}

interface ProjectionServiceDeps {
  accountsFor: (userId: string) => AccountRepository;
  cardsFor: (userId: string) => CardRepository;
  transactionsFor: (userId: string) => TransactionRepository;
  installmentsFor: (userId: string) => InstallmentRepository;
  clock: Clock;
}

// Projected = real balance + what the linked cards owe in cycles up to today's open cycle (ADR-035, ADR-036).
// Cycles after today's are left out, so a later installment is counted once, when its invoice opens.
export function createProjectionService({
  accountsFor,
  cardsFor,
  transactionsFor,
  installmentsFor,
  clock,
}: ProjectionServiceDeps): ProjectionService {
  return {
    async refresh(userId, accountId) {
      const accounts = accountsFor(userId);
      const account = await accounts.findById(accountId);
      if (account === null) return;

      let projectedCents = account.actualBalanceCents;
      for (const card of await cardsFor(userId).listByAccount(accountId)) {
        projectedCents += await cardDebtCents(userId, card, clock.today());
      }
      await accounts.setProjectedBalance(accountId, projectedCents);
    },
  };

  async function cardDebtCents(userId: string, card: Card, today: string): Promise<number> {
    const cutoff = statementPeriodFor(today, card.closingDay);
    const purchases = await transactionsFor(userId).sumUnpaidCardCycles(card.id, cutoff);
    // A pending installment counts only through the invoice it falls into (FS-45).
    const installments = await installmentsFor(userId).listPlannedByCard(card.id);
    const pending = installments
      .filter((installment) => statementPeriodFor(installment.plannedDate, card.closingDay) <= cutoff)
      .reduce((total, installment) => total + installment.amountCents, 0);
    return purchases + pending;
  }
}
