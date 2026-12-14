import type { Clock } from "@/shared/types";
import type { BudgetRepository, ReserveCover } from "@/domains/finance/ports/budget-repository.port";
import {
  BUDGET_DEFAULTS,
  type BudgetSettings,
  type CategoryBudget,
  type NewCategoryBudget,
  type PeriodInput,
} from "@/domains/finance/types/budget.types";
import type { CategoryName } from "@/domains/finance/types/category.types";
import { firstOfMonth } from "@/domains/finance/utils/date.util";

export interface BudgetService {
  get(userId: string): Promise<BudgetSnapshot>;
  setPeriod(userId: string, input: PeriodInput): Promise<BudgetSettings>;
  setCategory(userId: string, category: CategoryName, input: NewCategoryBudget): Promise<CategoryBudget>;
  recordSurplus(userId: string, categoryBudgetId: string, periodMonth: string, amountCents: number): Promise<boolean>;
  coverOverspend(
    userId: string,
    categoryBudgetId: string,
    periodMonth: string,
    overspendCents: number,
  ): Promise<ReserveCover>;
  coveredOverspend(userId: string, periodMonth: string): Promise<Map<string, number>>;
}

export interface BudgetSnapshot extends BudgetSettings {
  categories: CategoryBudget[];
}

interface BudgetServiceDeps {
  repositoryFor: (userId: string) => BudgetRepository;
  clock: Clock;
}

export function createBudgetService({ repositoryFor, clock }: BudgetServiceDeps): BudgetService {
  return {
    // FS-18: no amount exists until the user sets one, so a new user gets the defaults and no categories.
    async get(userId) {
      const repository = repositoryFor(userId);
      const settings = (await repository.findSettings()) ?? BUDGET_DEFAULTS;
      return { ...settings, categories: await repository.listCategories() };
    },
    setPeriod: (userId, input) => repositoryFor(userId).upsertPeriod(input),
    // The start month comes from the injected clock, never from the database (FS-04 window starts today).
    setCategory: (userId, category, input) =>
      repositoryFor(userId).upsertCategory(category, input, firstOfMonth(clock.today())),
    recordSurplus: (userId, categoryBudgetId, periodMonth, amountCents) =>
      repositoryFor(userId).recordSurplus(categoryBudgetId, periodMonth, amountCents),
    coverOverspend: (userId, categoryBudgetId, periodMonth, overspendCents) =>
      repositoryFor(userId).coverOverspend(categoryBudgetId, periodMonth, overspendCents),
    coveredOverspend: (userId, periodMonth) => repositoryFor(userId).coveredOverspend(periodMonth),
  };
}
