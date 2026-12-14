import type { Result } from "@/shared/types";
import type { AccountRepository } from "@/domains/finance/ports/account-repository.port";
import type { CardRepository } from "@/domains/finance/ports/card-repository.port";
import type { TransactionRepository } from "@/domains/finance/ports/transaction-repository.port";
import type { NewCorrection, Transaction } from "@/domains/finance/types/transaction.types";

export interface TransactionService {
  createCorrection(userId: string, input: NewCorrection): Promise<Result<Transaction, MissingReference>>;
  getById(userId: string, id: string): Promise<Result<Transaction, "transaction-not-found">>;
  listByCompetenceMonth(userId: string, competenceMonth: string): Promise<MonthTransactions>;
}

export interface MonthTransactions {
  totalCents: number;
  transactions: Transaction[];
}

type MissingReference = "account-not-found" | "card-not-found";

interface TransactionServiceDeps {
  transactionsFor: (userId: string) => TransactionRepository;
  cardsFor: (userId: string) => CardRepository;
  accountsFor: (userId: string) => AccountRepository;
}

export function createTransactionService({
  transactionsFor,
  cardsFor,
  accountsFor,
}: TransactionServiceDeps): TransactionService {
  return {
    async createCorrection(userId, input) {
      const missing = await findMissingReference(userId, input);
      if (missing !== null) return { ok: false, error: missing };
      return { ok: true, value: await transactionsFor(userId).insert(input) };
    },
    async getById(userId, id) {
      const transaction = await transactionsFor(userId).findById(id);
      if (transaction === null) return { ok: false, error: "transaction-not-found" };
      return { ok: true, value: transaction };
    },
    async listByCompetenceMonth(userId, competenceMonth) {
      const transactions = await transactionsFor(userId).listByCompetenceMonth(competenceMonth);
      return { totalCents: sumCents(transactions), transactions };
    },
  };

  async function findMissingReference(userId: string, input: NewCorrection): Promise<MissingReference | null> {
    if (input.cardId !== null && (await cardsFor(userId).findById(input.cardId)) === null) return "card-not-found";
    if (input.accountId !== null && (await accountsFor(userId).findById(input.accountId)) === null) {
      return "account-not-found";
    }
    return null;
  }
}

function sumCents(transactions: Transaction[]): number {
  return transactions.reduce((total, transaction) => total + transaction.amountCents, 0);
}
