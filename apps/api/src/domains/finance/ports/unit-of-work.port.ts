import type { AccountRepository } from "@/domains/finance/ports/account-repository.port";
import type { CardRepository } from "@/domains/finance/ports/card-repository.port";
import type { InstallmentRepository } from "@/domains/finance/ports/installment-repository.port";
import type { PdfImportRepository } from "@/domains/finance/ports/pdf-import-repository.port";
import type { StatementRepository } from "@/domains/finance/ports/statement-repository.port";
import type { TransactionRepository } from "@/domains/finance/ports/transaction-repository.port";
import type { TransferRepository } from "@/domains/finance/ports/transfer-repository.port";

// Repositories bound to one database transaction. Writes that must stand together use these.
export interface TransactionalRepositories {
  transactionsFor(userId: string): TransactionRepository;
  statementsFor(userId: string): StatementRepository;
  installmentsFor(userId: string): InstallmentRepository;
  transfersFor(userId: string): TransferRepository;
  accountsFor(userId: string): AccountRepository;
  cardsFor(userId: string): CardRepository;
  importsFor(userId: string): PdfImportRepository;
}

export type RunInTransaction = <T>(work: (repositories: TransactionalRepositories) => Promise<T>) => Promise<T>;
