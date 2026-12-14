import { createUserRepository, type UserRepository } from "@/domains/auth";
import {
  createAccountRepository,
  createAccountService,
  createCardRepository,
  createCardService,
  createPdfImportRepository,
  createPdfImportService,
  createTransactionRepository,
  createTransactionService,
  type AccountService,
  type CardService,
  type PdfImportService,
  type TransactionService,
} from "@/domains/finance";
import type { Db } from "@/infra/db";
import { createUnpdfExtractSource } from "@/infra/extract";
import type { ObjectStorage } from "@/shared/types";

export interface Container {
  jwtSecret: string;
  users: UserRepository;
  accounts: AccountService;
  cards: CardService;
  transactions: TransactionService;
  pdfImports: PdfImportService;
  storage: ObjectStorage;
}

interface ContainerOptions {
  db: Db;
  jwtSecret: string;
  storage: ObjectStorage;
}

export function createContainer({ db, jwtSecret, storage }: ContainerOptions): Container {
  return {
    jwtSecret,
    users: createUserRepository(db),
    accounts: createAccountService((userId) => createAccountRepository(db, userId)),
    cards: createCardService({
      cardsFor: (userId) => createCardRepository(db, userId),
      accountsFor: (userId) => createAccountRepository(db, userId),
    }),
    transactions: createTransactionService({
      transactionsFor: (userId) => createTransactionRepository(db, userId),
      cardsFor: (userId) => createCardRepository(db, userId),
      accountsFor: (userId) => createAccountRepository(db, userId),
    }),
    pdfImports: createPdfImportService({
      importsFor: (userId) => createPdfImportRepository(db, userId),
      storage,
      extractSource: createUnpdfExtractSource(),
    }),
    storage,
  };
}
