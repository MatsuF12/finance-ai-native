import type { FinancialSummary, NewFinancialSummary } from "@/domains/finance/types/summary.types";

export interface SummaryRepository {
  insertForDay(input: NewFinancialSummary): Promise<void>;
  list(): Promise<FinancialSummary[]>;
}
