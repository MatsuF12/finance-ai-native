import type { Result } from "@/shared/types";
import type { AccountRepository } from "@/domains/finance/ports/account-repository.port";
import type { CardRepository } from "@/domains/finance/ports/card-repository.port";
import type { StatementRepository } from "@/domains/finance/ports/statement-repository.port";
import type { TransactionRepository } from "@/domains/finance/ports/transaction-repository.port";
import type { RunInTransaction } from "@/domains/finance/ports/unit-of-work.port";
import type { Transaction } from "@/domains/finance/types/transaction.types";
import { firstOfMonth } from "@/domains/finance/utils/date.util";

export interface StatementPaymentRequest {
  cardId: string;
  periodStart: string;
  accountId: string;
  paidAt: string;
}

export interface StatementService {
  pay(userId: string, request: StatementPaymentRequest): Promise<Result<Transaction, PayError>>;
}

type PayError = "card-not-found" | "account-not-found" | "statement-already-paid" | "nothing-to-pay";

interface StatementServiceDeps {
  transactionsFor: (userId: string) => TransactionRepository;
  statementsFor: (userId: string) => StatementRepository;
  cardsFor: (userId: string) => CardRepository;
  accountsFor: (userId: string) => AccountRepository;
  runInTransaction: RunInTransaction;
}

// Paying a statement posts one outflow on the payment date. The purchases keep their own purchase dates,
// so the same purchase never counts twice (FS-29).
export function createStatementService({
  transactionsFor,
  statementsFor,
  cardsFor,
  accountsFor,
  runInTransaction,
}: StatementServiceDeps): StatementService {
  return {
    async pay(userId, request) {
      if ((await cardsFor(userId).findById(request.cardId)) === null) return { ok: false, error: "card-not-found" };
      if ((await accountsFor(userId).findById(request.accountId)) === null) {
        return { ok: false, error: "account-not-found" };
      }
      if (await statementsFor(userId).existsFor(request.cardId, request.periodStart)) {
        return { ok: false, error: "statement-already-paid" };
      }

      const totalCents = await transactionsFor(userId).sumCardCycle(request.cardId, request.periodStart);
      if (totalCents >= 0) return { ok: false, error: "nothing-to-pay" };

      // The payment and the statement row are written together, or not at all.
      const payment = await runInTransaction(async (repositories) => {
        const created = await repositories.transactionsFor(userId).insert({
          type: "statement_payment",
          description: "Pagamento de fatura",
          merchant: "Fatura do cartão",
          amountCents: totalCents,
          purchaseDate: request.paidAt,
          competenceMonth: firstOfMonth(request.paidAt),
          statementPeriod: null,
          cardId: null,
          accountId: request.accountId,
          category: null,
          tags: [],
        });
        await repositories.statementsFor(userId).insert({
          cardId: request.cardId,
          periodStart: request.periodStart,
          totalCents,
          paidAt: request.paidAt,
          paymentTransactionId: created.id,
        });
        return created;
      });
      return { ok: true, value: payment };
    },
  };
}
