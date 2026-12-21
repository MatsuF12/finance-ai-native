import { addDays, daysBetween } from "@/domains/finance/utils/budget-period.util";
import { decimalToCents } from "@/domains/finance/utils/format.util";
import type {
  AccountItem,
  CommitmentItem,
  DashboardCategory,
  DashboardTransaction,
} from "@/domains/finance/types/finance-api.types";

export interface GoalTotals {
  spentCents: number;
  limitCents: number;
  percent: number;
}

export interface DailySpend {
  date: string;
  cents: number;
}

export function accountTotalsOf(accounts: AccountItem[]): { projectedCents: number; realCents: number } {
  return {
    projectedCents: sum(accounts.map((account) => decimalToCents(account.projected_balance))),
    realCents: sum(accounts.map((account) => decimalToCents(account.actual_balance))),
  };
}

export function goalTotalsOf(categories: DashboardCategory[]): GoalTotals {
  const spentCents = sum(categories.map((category) => decimalToCents(category.spent)));
  const limitCents = sum(categories.map((category) => decimalToCents(category.limit)));
  return { spentCents, limitCents, percent: percentOf(spentCents, limitCents) };
}

export function usedPercentOf(category: DashboardCategory): number {
  return percentOf(decimalToCents(category.spent), decimalToCents(category.limit));
}

export function busiestCategoryOf(categories: DashboardCategory[]): DashboardCategory | undefined {
  let busiest: DashboardCategory | undefined;
  for (const category of categories) {
    if (busiest === undefined || usedPercentOf(category) > usedPercentOf(busiest)) busiest = category;
  }
  return busiest;
}

export function dailySpendOf(transactions: DashboardTransaction[], from: string, today: string): DailySpend[] {
  const dayCount = Math.max(daysBetween(from, today) + 1, 0);
  return Array.from({ length: dayCount }, (_, index) => {
    const date = addDays(from, index);
    const spent = transactions.filter((transaction) => transaction.purchase_date === date && isSpending(transaction));
    return { date, cents: sum(spent.map((transaction) => outflowCentsOf(transaction.amount))) };
  });
}

export function nextDueOf(commitments: CommitmentItem[], today: string): CommitmentItem | undefined {
  const upcoming = commitments.filter((commitment) => commitment.status !== "paid" && commitment.planned_date >= today);
  return upcoming.sort((a, b) => a.planned_date.localeCompare(b.planned_date))[0];
}

export function percentOf(part: number, whole: number): number {
  return whole > 0 ? Math.round((part * 100) / whole) : 0;
}

function isSpending(transaction: DashboardTransaction): boolean {
  return SPENDING_TYPES.has(transaction.type);
}

function outflowCentsOf(decimal: string): number {
  return Math.max(-decimalToCents(decimal), 0);
}

function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

const SPENDING_TYPES: ReadonlySet<string> = new Set(["normal", "correction"]);
