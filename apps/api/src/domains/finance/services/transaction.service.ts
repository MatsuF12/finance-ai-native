import type { Result } from "@/shared/types";
import type { AccountRepository } from "@/domains/finance/ports/account-repository.port";
import type { CardRepository } from "@/domains/finance/ports/card-repository.port";
import type { InstallmentRepository } from "@/domains/finance/ports/installment-repository.port";
import type { TransactionRepository } from "@/domains/finance/ports/transaction-repository.port";
import type { RunInTransaction, TransactionalRepositories } from "@/domains/finance/ports/unit-of-work.port";
import type { ProjectionService } from "@/domains/finance/services/projection.service";
import type {
  AccountMovement,
  NewTransaction,
  CategoryDayTotal,
  Transaction,
} from "@/domains/finance/types/transaction.types";
import type { CardPurchaseGroup } from "@/domains/finance/utils/daily-allowance.util";
import { statementPeriodFor } from "@/domains/finance/utils/statement-cycle.util";

export interface TransactionService {
  createTransaction(userId: string, input: NewTransaction): Promise<Result<Transaction, CreateError>>;
  getById(userId: string, id: string): Promise<Result<Transaction, "transaction-not-found">>;
  listByCompetenceMonth(userId: string, competenceMonth: string): Promise<MonthTransactions>;
  listByPurchasePeriod(userId: string, fromDate: string, untilDate: string): Promise<MonthTransactions>;
  cardPurchasesThrough(userId: string, fromDate: string, throughDate: string): Promise<CardPurchaseGroup[]>;
  listAccountMovements(userId: string, accountId: string, competenceMonth: string): Promise<AccountMovement[]>;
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
  projection: ProjectionService;
}

export function createTransactionService({
  transactionsFor,
  cardsFor,
  accountsFor,
  installmentsFor,
  runInTransaction,
  projection,
}: TransactionServiceDeps): TransactionService {
  return {
    async createTransaction(userId, input) {
      const check = await checkReferences(userId, input);
      if (!check.ok) return check;

      let transaction: Transaction;
      try {
        transaction = await runInTransaction(async (repositories) => {
          const created = await repositories.transactionsFor(userId).insert(input);
          if (input.accountId !== null) {
            await repositories
              .accountsFor(userId)
              .adjustActualBalance(input.accountId, input.amountCents, input.purchaseDate);
          }
          if (input.installmentId !== null) {
            await settleInstallment(repositories.installmentsFor(userId), input.installmentId, created);
          }
          return created;
        });
      } catch (error) {
        if (error instanceof ConcurrentSettlementError) return { ok: false, error: "installment-already-paid" };
        throw error;
      }
      const accountId = input.accountId ?? (await linkedAccountOf(userId, input.cardId));
      if (accountId !== null) await projection.refresh(userId, accountId);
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
    async listByPurchasePeriod(userId, fromDate, untilDate) {
      const transactions = await transactionsFor(userId).listByPurchasePeriod(fromDate, untilDate);
      return { totalCents: sumSpendCents(transactions), transactions };
    },
    cardPurchasesThrough: (userId, fromDate, throughDate) =>
      transactionsFor(userId).sumCardPurchasesThrough(fromDate, throughDate),
    listAccountMovements: (userId, accountId, competenceMonth) =>
      transactionsFor(userId).listAccountMovements(accountId, competenceMonth),
    categoryDayTotals: (userId, fromDate, untilDate, throughDate) =>
      transactionsFor(userId).sumByCategory(fromDate, untilDate, throughDate),
  };

  async function linkedAccountOf(userId: string, cardId: string | null): Promise<string | null> {
    if (cardId === null) return null;
    return (await cardsFor(userId).findById(cardId))?.accountId ?? null;
  }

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

  async function settleInstallment(
    installments: InstallmentRepository,
    installmentId: string,
    transaction: Transaction,
  ): Promise<void> {
    const settled = await installments.settle(installmentId, transaction.id, transaction.purchaseDate);
    if (settled === null) throw new ConcurrentSettlementError();
  }
}

class ConcurrentSettlementError extends Error {}

export async function recordImportedTransaction(
  repositories: TransactionalRepositories,
  userId: string,
  input: NewTransaction,
): Promise<Transaction> {
  const created = await repositories.transactionsFor(userId).insertImported(input);
  if (input.accountId !== null) {
    await repositories.accountsFor(userId).adjustActualBalance(input.accountId, input.amountCents, input.purchaseDate);
  }
  return created;
}

function sumSpendCents(transactions: Transaction[]): number {
  return transactions
    .filter((transaction) => transaction.type !== "statement_payment" && transaction.countsAsSpend)
    .reduce((total, transaction) => total + transaction.amountCents, 0);
}
