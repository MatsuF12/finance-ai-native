import type { InstallmentRepository } from "@/domains/finance/ports/installment-repository.port";
import type { StatementRepository } from "@/domains/finance/ports/statement-repository.port";
import type { TransactionRepository } from "@/domains/finance/ports/transaction-repository.port";

// Repositories bound to one database transaction. Writes that must stand together use these.
export interface TransactionalRepositories {
  transactionsFor(userId: string): TransactionRepository;
  statementsFor(userId: string): StatementRepository;
  installmentsFor(userId: string): InstallmentRepository;
}

export type RunInTransaction = <T>(work: (repositories: TransactionalRepositories) => Promise<T>) => Promise<T>;
