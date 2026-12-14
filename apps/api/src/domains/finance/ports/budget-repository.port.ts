import type { CategoryName } from "@/domains/finance/types/category.types";
import type {
  BudgetSettings,
  CategoryBudget,
  NewCategoryBudget,
  PeriodInput,
} from "@/domains/finance/types/budget.types";

export interface ReserveCover {
  coveredCents: number;
  reserveBalanceCents: number;
}

export interface BudgetRepository {
  findSettings(): Promise<BudgetSettings | null>;
  upsertPeriod(input: PeriodInput): Promise<BudgetSettings>;
  listCategories(): Promise<CategoryBudget[]>;
  upsertCategory(category: CategoryName, input: NewCategoryBudget, startMonth: string): Promise<CategoryBudget>;
  recordSurplus(categoryBudgetId: string, periodMonth: string, amountCents: number): Promise<boolean>;
  coverOverspend(categoryBudgetId: string, periodMonth: string, overspendCents: number): Promise<ReserveCover>;
  // Reserve money already taken for the period, keyed by category budget id.
  coveredOverspend(periodMonth: string): Promise<Map<string, number>>;
}
