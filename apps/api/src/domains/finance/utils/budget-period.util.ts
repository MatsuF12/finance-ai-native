import type { CategoryDayTotal } from "@/domains/finance/types/transaction.types";
import { addMonths, dayOfMonthIn, firstOfMonth } from "@/domains/finance/utils/date.util";

export function budgetMonthOf(isoDate: string, startDay: number): string {
  const monthStart = firstOfMonth(isoDate);
  return isoDate >= dayOfMonthIn(monthStart, 0, startDay) ? monthStart : addMonths(monthStart, -1);
}

export function budgetDatesOf(budgetMonth: string, startDay: number): { from: string; until: string } {
  return { from: dayOfMonthIn(budgetMonth, 0, startDay), until: dayOfMonthIn(budgetMonth, 1, startDay) };
}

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
