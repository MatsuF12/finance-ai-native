import type { FinancialSummary, NewFinancialSummary } from "@/domains/finance/types/summary.types";

export interface SummaryRepository {
  // Writes nothing when the user already has a summary for that day (the cron may run twice).
  insertForDay(input: NewFinancialSummary): Promise<void>;
  list(): Promise<FinancialSummary[]>;
}
