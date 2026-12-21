import type { JWTVerifyGetKey } from "jose";
import { createUserRepository, type UserRepository } from "@/domains/auth";
import {
  createAccountRepository,
  createAccountService,
  createBudgetCloseService,
  createCardStatementService,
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
  type CardStatementService,
  type DashboardService,
  type InstallmentService,
  type PdfImportService,
  type StatementService,
  type SummaryService,
  type TransactionService,
  type TransferService,
} from "@/domains/finance";
import type { RunInTransaction, TransactionalRepositories } from "@/domains/finance";
import {
  createAssistantConversationRepository,
  createAssistantService,
  type AssistantService,
  type InferencePort,
} from "@/domains/ai";
import { createAssistantTools } from "@/app/assistant/assistant-tools";
import type { Db } from "@/infra/db";
import { createPgFailureLimiter, type FailureLimiter } from "@/infra/rate-limit";
import { createUnpdfExtractSource } from "@/infra/extract";
import { createUserDocumentIndexer, type IndexerDeps } from "@/domains/rag";
import { createPerf, measureDb, measureKeys, measureStorage } from "@/infra/perf";
import type { Clock, ExtractSource, ObjectStorage, Perf } from "@/shared/types";

export interface Container {
  jwtKeys: JWTVerifyGetKey;
  jwtIssuer: string;
  users: UserRepository;
  accounts: AccountService;
  cards: CardService;
  cardStatements: CardStatementService;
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
  cronSecret: string | undefined;
  cronFailures: FailureLimiter;
  assistantLimiter: FailureLimiter;
  importLimiter: FailureLimiter;
  webOrigin: string | undefined;
  perf: Perf;
}

interface ContainerOptions {
  db: Db;
  jwtKeys: JWTVerifyGetKey;
  jwtIssuer: string;
  storage: ObjectStorage;
  clock: Clock;
  inference: InferencePort;
  cronSecret?: string;
  webOrigin?: string;
  extractSource?: ExtractSource;
  perf?: Perf;
  documentRag?: IndexerDeps;
}

export function createContainer({
  db: rawDb,
  jwtKeys: rawJwtKeys,
  jwtIssuer,
  storage: rawStorage,
  clock,
  inference,
  cronSecret,
  webOrigin,
  extractSource = createUnpdfExtractSource(),
  perf = createPerf({ enabled: false }),
  documentRag,
}: ContainerOptions): Container {
  const db = measureDb(rawDb, perf);
  const storage = measureStorage(rawStorage, perf);
  const jwtKeys = measureKeys(rawJwtKeys, perf);
  const accountsFor = (userId: string) => createAccountRepository(db, userId);
  const cardsFor = (userId: string) => createCardRepository(db, userId);
  const installmentsFor = (userId: string) => createInstallmentRepository(db, userId);
  const transfersFor = (userId: string) => createTransferRepository(db, userId);
  const transactionsFor = (userId: string) => createTransactionRepository(db, userId);
  const statementsFor = (userId: string) => createStatementRepository(db, userId);
  const importsFor = (userId: string) => createPdfImportRepository(db, userId);
  const runInTransaction: RunInTransaction = (work) => db.withTransaction((tx) => work(repositoriesOn(tx)));
  const projection = createProjectionService({ accountsFor, cardsFor, transactionsFor, installmentsFor, clock });
  const cards = createCardService({ cardsFor, accountsFor, transactionsFor, installmentsFor, projection, clock });
  const cardStatements = createCardStatementService({ cardsFor, statementsFor, transactionsFor, clock });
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
  const accounts = createAccountService({ repositoryFor: accountsFor, projection });
  const dashboard = createDashboardService({ transactions, budgets, installments, accounts, clock });
  const summaries = createSummaryService({
    ownerIds: () => listSummaryOwnerIds(db),
    summariesFor: (userId) => createSummaryRepository(db, userId),
    budgets,
    dashboard,
    clock,
  });
  const pdfImports = createPdfImportService({
    importsFor,
    accountsFor,
    cardsFor,
    storage,
    extractSource,
    runInTransaction,
    projection,
    documentIndexer: documentRag === undefined ? undefined : createUserDocumentIndexer(documentRag),
  });
  const assistant = createAssistantService({
    inference,
    toolsFor: createAssistantTools({ pdfImports, transfers, dashboard, budgets, installmentsFor, clock }),
    conversationsFor: (userId) => createAssistantConversationRepository(db, userId),
    documentSearch:
      documentRag === undefined
        ? undefined
        : { ...documentRag, activeDocumentIds: (userId, ids) => importsFor(userId).findActiveIds(ids) },
  });

  return {
    jwtKeys,
    jwtIssuer,
    users: createUserRepository(db),
    accounts,
    cards,
    cardStatements,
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
    cronFailures: createPgFailureLimiter(db, { maxFailures: CRON_MAX_FAILURES, windowSeconds: CRON_WINDOW_SECONDS }),
    assistantLimiter: createPgFailureLimiter(db, {
      maxFailures: ASSISTANT_MAX_MESSAGES,
      windowSeconds: ASSISTANT_WINDOW_SECONDS,
    }),
    importLimiter: createPgFailureLimiter(db, {
      maxFailures: IMPORT_MAX_UPLOADS,
      windowSeconds: IMPORT_WINDOW_SECONDS,
    }),
    webOrigin,
    perf,
  };
}

const CRON_MAX_FAILURES = 10;
const CRON_WINDOW_SECONDS = 15 * 60;
const ASSISTANT_MAX_MESSAGES = 20;
const ASSISTANT_WINDOW_SECONDS = 60;
const IMPORT_MAX_UPLOADS = 10;
const IMPORT_WINDOW_SECONDS = 60 * 60;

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
