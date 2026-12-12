import { createUserRepository, type UserRepository } from "@/domains/auth";
import { createAccountRepository, createAccountService, type AccountService } from "@/domains/finance";
import type { Db } from "@/infra/db";

export interface Container {
  jwtSecret: string;
  users: UserRepository;
  accounts: AccountService;
}

interface ContainerOptions {
  db: Db;
  jwtSecret: string;
}

export function createContainer({ db, jwtSecret }: ContainerOptions): Container {
  return {
    jwtSecret,
    users: createUserRepository(db),
    accounts: createAccountService((userId) => createAccountRepository(db, userId)),
  };
}
