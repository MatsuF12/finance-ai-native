import type { NewCorrection, Transaction } from "@/domains/finance/types/transaction.types";

export interface TransactionRepository {
  insert(input: NewCorrection): Promise<Transaction>;
  listByCompetenceMonth(competenceMonth: string): Promise<Transaction[]>;
  findById(id: string): Promise<Transaction | null>;
}
