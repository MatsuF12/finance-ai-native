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
  createProjectionService,
  createStatementRepository,
  createSummaryRepository,
  createSummaryService,
  listSummaryOwnerIds,
  createStatementService,
  createTransactionRepository,
  createTransactionService,
  createTransferRepository,
  createTransferService,
  type AccountService,
  type BudgetCloseService,
  type BudgetService,
  type CardService,
  type DashboardService,
  type InstallmentService,
  type PdfImportService,
  type StatementService,
  type SummaryService,
  type TransactionService,
  type TransferService,
} from "@/domains/finance";
import type { RunInTransaction, TransactionalRepositories } from "@/domains/finance";
import { createAssistantService, type AssistantService, type InferencePort } from "@/domains/ai";
import { createAssistantTools } from "@/app/assistant/assistant-tools";
import type { Db } from "@/infra/db";
import { createUnpdfExtractSource } from "@/infra/extract";
import type { Clock, ExtractSource, ObjectStorage } from "@/shared/types";

export interface Container {
  jwtSecret: string;
  users: UserRepository;
  accounts: AccountService;
  cards: CardService;
  transactions: TransactionService;
  transfers: TransferService;
  pdfImports: PdfImportService;
  budgets: BudgetService;
  budgetClose: BudgetCloseService;
  installments: InstallmentService;
  statements: StatementService;
  dashboard: DashboardService;
  summaries: SummaryService;
  assistant: AssistantService;
  storage: ObjectStorage;
  // Sent by the worker cron (ADR-046). Without it, the cron routes refuse every call.
  cronSecret: string | undefined;
}

interface ContainerOptions {
  db: Db;
  jwtSecret: string;
  storage: ObjectStorage;
  clock: Clock;
  inference: InferencePort;
  cronSecret?: string;
  extractSource?: ExtractSource;
}

export function createContainer({
  db,
  jwtSecret,
  storage,
  clock,
  inference,
  cronSecret,
  extractSource = createUnpdfExtractSource(),
}: ContainerOptions): Container {
  const accountsFor = (userId: string) => createAccountRepository(db, userId);
  const cardsFor = (userId: string) => createCardRepository(db, userId);
  const installmentsFor = (userId: string) => createInstallmentRepository(db, userId);
  const transfersFor = (userId: string) => createTransferRepository(db, userId);
  const transactionsFor = (userId: string) => createTransactionRepository(db, userId);
  const statementsFor = (userId: string) => createStatementRepository(db, userId);
  const importsFor = (userId: string) => createPdfImportRepository(db, userId);
  const runInTransaction: RunInTransaction = (work) => db.withTransaction((tx) => work(repositoriesOn(tx)));
  const projection = createProjectionService({ accountsFor, cardsFor, transactionsFor, installmentsFor, clock });
  const transactions = createTransactionService({
    transactionsFor,
    cardsFor,
    accountsFor,
    installmentsFor,
    runInTransaction,
    projection,
  });
  const transfers = createTransferService({ transfersFor, accountsFor, runInTransaction, projection });
  const budgets = createBudgetService({ repositoryFor: (userId) => createBudgetRepository(db, userId), clock });
  const installments = createInstallmentService({ installmentsFor, cardsFor, projection });
  const budgetClose = createBudgetCloseService({
    ownerIds: () => listBudgetOwnerIds(db),
    budgets,
    transactions,
    clock,
  });
  const dashboard = createDashboardService({ transactions, budgets, installments, clock });
  const summaries = createSummaryService({
    ownerIds: () => listSummaryOwnerIds(db),
    summariesFor: (userId) => createSummaryRepository(db, userId),
    dashboard,
    clock,
  });
  const pdfImports = createPdfImportService({
    importsFor,
    accountsFor,
    storage,
    extractSource,
    runInTransaction,
    projection,
  });
  const assistant = createAssistantService({
    inference,
    toolsFor: createAssistantTools({ pdfImports, transfers, dashboard, clock }),
  });

  return {
    jwtSecret,
    users: createUserRepository(db),
    accounts: createAccountService(accountsFor),
    cards: createCardService({ cardsFor, accountsFor, projection }),
    transactions,
    transfers,
    pdfImports,
    assistant,
    budgets,
    budgetClose,
    installments,
    statements: createStatementService({
      transactionsFor,
      statementsFor,
      cardsFor,
      accountsFor,
      runInTransaction,
      projection,
    }),
    dashboard,
    summaries,
    storage,
    cronSecret,
  };
}

// Repositories that write through one transaction handle, so their writes commit or roll back together.
function repositoriesOn(scope: Db): TransactionalRepositories {
  return {
    transactionsFor: (userId) => createTransactionRepository(scope, userId),
    statementsFor: (userId) => createStatementRepository(scope, userId),
    installmentsFor: (userId) => createInstallmentRepository(scope, userId),
    transfersFor: (userId) => createTransferRepository(scope, userId),
    accountsFor: (userId) => createAccountRepository(scope, userId),
    cardsFor: (userId) => createCardRepository(scope, userId),
    importsFor: (userId) => createPdfImportRepository(scope, userId),
  };
}
