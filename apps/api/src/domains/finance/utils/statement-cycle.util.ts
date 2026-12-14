import { addDays, dayOfMonthIn } from "@/domains/finance/utils/date.util";

// A purchase on or before this month's closing day belongs to that statement. A later purchase goes to the next one.
// Returns the first day of the statement cycle (the day after the previous closing), which is what statement_period stores.
export function statementPeriodFor(purchaseDate: string, closingDay: number): string {
  const closingThisMonth = dayOfMonthIn(purchaseDate, 0, closingDay);
  const closingMonthOffset = purchaseDate <= closingThisMonth ? 0 : 1;
  const previousClosing = dayOfMonthIn(purchaseDate, closingMonthOffset - 1, closingDay);
  return addDays(previousClosing, 1);
}
