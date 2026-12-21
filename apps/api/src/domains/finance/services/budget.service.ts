import type { Clock } from "@/shared/types";
import type {
  BudgetRepository,
  OverspendEntry,
  ReserveCover,
  SurplusEntry,
} from "@/domains/finance/ports/budget-repository.port";
import {
  BUDGET_DEFAULTS,
  type BudgetSettings,
  type CategoryBudget,
  type NewBudgetCategory,
  type NewCategoryBudget,
  type PeriodInput,
  type ReserveMovement,
} from "@/domains/finance/types/budget.types";
import { firstOfMonth } from "@/domains/finance/utils/date.util";

export interface BudgetService {
  get(userId: string): Promise<BudgetSnapshot>;
  setPeriod(userId: string, input: PeriodInput): Promise<BudgetSettings>;
  setCategory(userId: string, category: string, input: NewCategoryBudget): Promise<CategoryBudget | null>;
  listCategoryNames(userId: string): Promise<string[]>;
  createCategory(userId: string, input: NewBudgetCategory): Promise<boolean>;
  recordSurplus(userId: string, categoryBudgetId: string, periodMonth: string, amountCents: number): Promise<boolean>;
  coverOverspend(
    userId: string,
    categoryBudgetId: string,
    periodMonth: string,
    overspendCents: number,
  ): Promise<ReserveCover>;
  coveredOverspend(userId: string, periodMonth: string): Promise<Map<string, number>>;
  reserveMovements(userId: string): Promise<ReserveMovement[]>;
  recordSurplusBatch(userId: string, entries: SurplusEntry[]): Promise<void>;
  coverOverspendBatch(userId: string, entries: OverspendEntry[]): Promise<void>;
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
    async get(userId) {
      const repository = repositoryFor(userId);
      const settings = (await repository.findSettings()) ?? BUDGET_DEFAULTS;
      return { ...settings, categories: await repository.listCategories() };
    },
    setPeriod: (userId, input) => repositoryFor(userId).upsertPeriod(input),
    setCategory: async (userId, category, input) => {
      const repository = repositoryFor(userId);
      await repository.ensureDefaultBudgetCategories();
      if (!(await repository.hasBudgetCategory(category))) return null;
      return repository.upsertCategory(category, input, firstOfMonth(clock.today()));
    },
    listCategoryNames: async (userId) => {
      const repository = repositoryFor(userId);
      await repository.ensureDefaultBudgetCategories();
      return repository.listBudgetCategoryNames();
    },
    createCategory: async (userId, input) => {
      const repository = repositoryFor(userId);
      await repository.ensureDefaultBudgetCategories();
      return repository.insertBudgetCategory(input);
    },
    recordSurplus: (userId, categoryBudgetId, periodMonth, amountCents) =>
      repositoryFor(userId).recordSurplus(categoryBudgetId, periodMonth, amountCents),
    coverOverspend: (userId, categoryBudgetId, periodMonth, overspendCents) =>
      repositoryFor(userId).coverOverspend(categoryBudgetId, periodMonth, overspendCents),
    coveredOverspend: (userId, periodMonth) => repositoryFor(userId).coveredOverspend(periodMonth),
    reserveMovements: (userId) => repositoryFor(userId).listReserveMovements(),
    recordSurplusBatch: (userId, entries) => repositoryFor(userId).recordSurplusBatch(entries),
    coverOverspendBatch: (userId, entries) => repositoryFor(userId).coverOverspendBatch(entries),
  };
}
