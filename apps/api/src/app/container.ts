import { createUserRepository, type UserRepository } from "@/domains/auth";
import {
  createAccountRepository,
  createAccountService,
  createBudgetCloseService,
  createBudgetRepository,
  createBudgetService,
  listBudgetOwnerIds,
  createCardRepository,
  createCardService,
  createDashboardService,
  createInstallmentRepository,
  createInstallmentService,
  createPdfImportRepository,
  createPdfImportService,
  createStatementRepository,
  createStatementService,
  createTransactionRepository,
  createTransactionService,
  type AccountService,
  type BudgetCloseService,
  type BudgetService,
  type CardService,
  type DashboardService,
  type InstallmentService,
  type PdfImportService,
  type StatementService,
  type TransactionService,
} from "@/domains/finance";
import type { RunInTransaction, TransactionalRepositories } from "@/domains/finance";
import type { Db } from "@/infra/db";
import { createUnpdfExtractSource } from "@/infra/extract";
import type { Clock, ObjectStorage } from "@/shared/types";

export interface Container {
  jwtSecret: string;
  users: UserRepository;
  accounts: AccountService;
  cards: CardService;
  transactions: TransactionService;
  pdfImports: PdfImportService;
  budgets: BudgetService;
  budgetClose: BudgetCloseService;
  installments: InstallmentService;
  statements: StatementService;
  dashboard: DashboardService;
  storage: ObjectStorage;
  // Shared with the worker cron. Without it, the close route refuses every call.
  workerSecret: string | undefined;
}

interface ContainerOptions {
  db: Db;
  jwtSecret: string;
  storage: ObjectStorage;
  clock: Clock;
  workerSecret?: string;
}

export function createContainer({ db, jwtSecret, storage, clock, workerSecret }: ContainerOptions): Container {
  const accountsFor = (userId: string) => createAccountRepository(db, userId);
  const cardsFor = (userId: string) => createCardRepository(db, userId);
  const installmentsFor = (userId: string) => createInstallmentRepository(db, userId);
  const runInTransaction: RunInTransaction = (work) => db.withTransaction((tx) => work(repositoriesOn(tx)));
  const transactions = createTransactionService({
    transactionsFor: (userId) => createTransactionRepository(db, userId),
    cardsFor,
    accountsFor,
    installmentsFor,
    runInTransaction,
  });
  const budgets = createBudgetService({ repositoryFor: (userId) => createBudgetRepository(db, userId), clock });
  const installments = createInstallmentService({ installmentsFor, cardsFor });
  const budgetClose = createBudgetCloseService({
    ownerIds: () => listBudgetOwnerIds(db),
    budgets,
    transactions,
    clock,
  });

  return {
    jwtSecret,
    users: createUserRepository(db),
    accounts: createAccountService(accountsFor),
    cards: createCardService({ cardsFor, accountsFor }),
    transactions,
    pdfImports: createPdfImportService({
      importsFor: (userId) => createPdfImportRepository(db, userId),
      storage,
      extractSource: createUnpdfExtractSource(),
    }),
    budgets,
    budgetClose,
    installments,
    statements: createStatementService({
      transactionsFor: (userId) => createTransactionRepository(db, userId),
      statementsFor: (userId) => createStatementRepository(db, userId),
      cardsFor,
      accountsFor,
      runInTransaction,
    }),
    dashboard: createDashboardService({ transactions, budgets, installments, clock }),
    storage,
    workerSecret,
  };
}

// Repositories that write through one transaction handle, so their writes commit or roll back together.
function repositoriesOn(scope: Db): TransactionalRepositories {
  return {
    transactionsFor: (userId) => createTransactionRepository(scope, userId),
    statementsFor: (userId) => createStatementRepository(scope, userId),
    installmentsFor: (userId) => createInstallmentRepository(scope, userId),
  };
}
