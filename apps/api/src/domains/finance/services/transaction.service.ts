import type { Result } from "@/shared/types";
import type { AccountRepository } from "@/domains/finance/ports/account-repository.port";
import type { CardRepository } from "@/domains/finance/ports/card-repository.port";
import type { InstallmentRepository } from "@/domains/finance/ports/installment-repository.port";
import type { TransactionRepository } from "@/domains/finance/ports/transaction-repository.port";
import type { RunInTransaction } from "@/domains/finance/ports/unit-of-work.port";
import type { NewTransaction, CategoryDayTotal, Transaction } from "@/domains/finance/types/transaction.types";
import { statementPeriodFor } from "@/domains/finance/utils/statement-cycle.util";

export interface TransactionService {
  createTransaction(userId: string, input: NewTransaction): Promise<Result<Transaction, CreateError>>;
  getById(userId: string, id: string): Promise<Result<Transaction, "transaction-not-found">>;
  listByCompetenceMonth(userId: string, competenceMonth: string): Promise<MonthTransactions>;
  categoryDayTotals(
    userId: string,
    fromDate: string,
    untilDate: string,
    throughDate: string | null,
  ): Promise<CategoryDayTotal[]>;
}

export interface MonthTransactions {
  totalCents: number;
  transactions: Transaction[];
}

type CreateError =
  | "account-not-found"
  | "card-not-found"
  | "statement-period-mismatch"
  | "installment-not-found"
  | "installment-already-paid";

interface TransactionServiceDeps {
  transactionsFor: (userId: string) => TransactionRepository;
  cardsFor: (userId: string) => CardRepository;
  accountsFor: (userId: string) => AccountRepository;
  installmentsFor: (userId: string) => InstallmentRepository;
  runInTransaction: RunInTransaction;
}

export function createTransactionService({
  transactionsFor,
  cardsFor,
  accountsFor,
  installmentsFor,
  runInTransaction,
}: TransactionServiceDeps): TransactionService {
  return {
    async createTransaction(userId, input) {
      const check = await checkReferences(userId, input);
      if (!check.ok) return check;

      // The purchase and the installment it settles stand or fall together (FS-39).
      const transaction = await runInTransaction(async (repositories) => {
        const created = await repositories.transactionsFor(userId).insert(input);
        if (input.installmentId !== null) {
          await settleInstallment(repositories.installmentsFor(userId), input.installmentId, created);
        }
        return created;
      });
      return { ok: true, value: transaction };
    },
    async getById(userId, id) {
      const transaction = await transactionsFor(userId).findById(id);
      if (transaction === null) return { ok: false, error: "transaction-not-found" };
      return { ok: true, value: transaction };
    },
    async listByCompetenceMonth(userId, competenceMonth) {
      const transactions = await transactionsFor(userId).listByCompetenceMonth(competenceMonth);
      return { totalCents: sumSpendCents(transactions), transactions };
    },
    categoryDayTotals: (userId, fromDate, untilDate, throughDate) =>
      transactionsFor(userId).sumByCategory(fromDate, untilDate, throughDate),
  };

  async function checkReferences(userId: string, input: NewTransaction): Promise<Result<null, CreateError>> {
    if (input.accountId !== null && (await accountsFor(userId).findById(input.accountId)) === null) {
      return { ok: false, error: "account-not-found" };
    }
    const cardCheck = await checkCard(userId, input);
    if (!cardCheck.ok) return cardCheck;
    return checkInstallment(userId, input);
  }

  async function checkCard(userId: string, input: NewTransaction): Promise<Result<null, CreateError>> {
    if (input.cardId === null) return { ok: true, value: null };

    const card = await cardsFor(userId).findById(input.cardId);
    if (card === null) return { ok: false, error: "card-not-found" };
    if (input.statementPeriod !== statementPeriodFor(input.purchaseDate, card.closingDay)) {
      return { ok: false, error: "statement-period-mismatch" };
    }
    return { ok: true, value: null };
  }

  async function checkInstallment(userId: string, input: NewTransaction): Promise<Result<null, CreateError>> {
    if (input.installmentId === null) return { ok: true, value: null };

    const installment = await installmentsFor(userId).findById(input.installmentId);
    if (installment === null) return { ok: false, error: "installment-not-found" };
    if (installment.status === "paid") return { ok: false, error: "installment-already-paid" };
    return { ok: true, value: null };
  }

  // The check ran just before, so a missing planned row here means a concurrent settlement won the race.
  async function settleInstallment(
    installments: InstallmentRepository,
    installmentId: string,
    transaction: Transaction,
  ): Promise<void> {
    const settled = await installments.settle(installmentId, transaction.id, transaction.purchaseDate);
    if (settled === null) throw new Error("installment settled by a concurrent request");
  }
}

// Statement payments settle card purchases that already count on their purchase date, so they add nothing to spend.
function sumSpendCents(transactions: Transaction[]): number {
  return transactions
    .filter((transaction) => transaction.type !== "statement_payment")
    .reduce((total, transaction) => total + transaction.amountCents, 0);
}
