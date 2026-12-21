import { addDays, dayOfMonthIn } from "@/domains/finance/utils/date.util";

export function statementPeriodFor(purchaseDate: string, closingDay: number): string {
  const closingThisMonth = dayOfMonthIn(purchaseDate, 0, closingDay);
  const closingMonthOffset = purchaseDate <= closingThisMonth ? 0 : 1;
  const previousClosing = dayOfMonthIn(purchaseDate, closingMonthOffset - 1, closingDay);
  return addDays(previousClosing, 1);
}

export function statementClosingDateFor(periodStart: string, closingDay: number): string {
  const closingThisMonth = dayOfMonthIn(periodStart, 0, closingDay);
  return closingThisMonth >= periodStart ? closingThisMonth : dayOfMonthIn(periodStart, 1, closingDay);
}

export function statementDueDateFor(closingDate: string, dueDay: number): string {
  const dueThisMonth = dayOfMonthIn(closingDate, 0, dueDay);
  return dueThisMonth > closingDate ? dueThisMonth : dayOfMonthIn(closingDate, 1, dueDay);
}
