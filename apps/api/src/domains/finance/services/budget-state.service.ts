import type { BudgetSnapshot } from "@/domains/finance/services/budget.service";
import type { TransactionService } from "@/domains/finance/services/transaction.service";
import { MAX_CARRYOVER_MONTHS, type CategoryBudget } from "@/domains/finance/types/budget.types";
import type { CategoryDayTotal } from "@/domains/finance/types/transaction.types";
import { simulateLedger, type CategoryLedger } from "@/domains/finance/utils/budget-ledger.util";
import { budgetDatesOf, spendByCategoryMonth } from "@/domains/finance/utils/budget-period.util";

export interface CategoryState {
  budget: CategoryBudget;
  ledger: CategoryLedger;
}

// Positive spend in cents, per category and budget month.
export type SpendMap = Map<string, Map<string, number>>;

export interface BudgetStates {
  states: CategoryState[];
  spendMap: SpendMap;
}

// Spend history from the earliest category start to `lastMonth`, so each carryover ledger has every month it needs.
export async function loadBudgetStates(
  userId: string,
  budget: BudgetSnapshot,
  lastMonth: string,
  transactions: TransactionService,
): Promise<BudgetStates> {
  const history = await categoryHistory(userId, budget, lastMonth, transactions);
  const spendMap = spendByCategoryMonth(history, budget.startDay);
  const states = budget.categories.map((categoryBudget) => stateOf(categoryBudget, spendMap, lastMonth));
  return { states, spendMap };
}

export function spendOf(spendMap: SpendMap, category: string, budgetMonth: string): number {
  return spendMap.get(category)?.get(budgetMonth) ?? 0;
}

async function categoryHistory(
  userId: string,
  budget: BudgetSnapshot,
  lastMonth: string,
  transactions: TransactionService,
): Promise<CategoryDayTotal[]> {
  const earliest = budget.categories.map((categoryBudget) => categoryBudget.startMonth).sort()[0];
  if (earliest === undefined) return [];
  const from = budgetDatesOf(earliest, budget.startDay).from;
  const until = budgetDatesOf(lastMonth, budget.startDay).until;
  return transactions.categoryDayTotals(userId, from, until, null);
}

function stateOf(categoryBudget: CategoryBudget, spendMap: SpendMap, lastMonth: string): CategoryState {
  const ledger = simulateLedger(
    {
      limitCents: categoryBudget.limitCents,
      windowMonths: Math.min(categoryBudget.carryoverWindowMonths, MAX_CARRYOVER_MONTHS),
      startMonth: categoryBudget.startMonth,
      spentByMonth: spendMap.get(categoryBudget.category) ?? new Map(),
    },
    lastMonth,
  );
  return { budget: categoryBudget, ledger };
}
