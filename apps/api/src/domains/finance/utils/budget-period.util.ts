import type { CategoryDayTotal } from "@/domains/finance/types/transaction.types";
import { addMonths, dayOfMonthIn, firstOfMonth } from "@/domains/finance/utils/date.util";

// A budget period starts on the user's start day (FS-36). Each calendar month holds one period start, so the
// month of that start names the period: the period from day 5 of December is the December budget.
export function budgetMonthOf(isoDate: string, startDay: number): string {
  const monthStart = firstOfMonth(isoDate);
  return isoDate >= dayOfMonthIn(monthStart, 0, startDay) ? monthStart : addMonths(monthStart, -1);
}

// Purchases dated in [from, until) belong to the budget month.
export function budgetDatesOf(budgetMonth: string, startDay: number): { from: string; until: string } {
  return { from: dayOfMonthIn(budgetMonth, 0, startDay), until: dayOfMonthIn(budgetMonth, 1, startDay) };
}

// Positive spend in cents, per category and budget month.
export function spendByCategoryMonth(rows: CategoryDayTotal[], startDay: number): Map<string, Map<string, number>> {
  const spend = new Map<string, Map<string, number>>();
  for (const row of rows) {
    const months = spend.get(row.category) ?? new Map<string, number>();
    const month = budgetMonthOf(row.purchaseDate, startDay);
    months.set(month, (months.get(month) ?? 0) - row.totalCents);
    spend.set(row.category, months);
  }
  return spend;
}
