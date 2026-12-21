import type {
  BudgetSettings,
  CategoryBudget,
  NewBudgetCategory,
  NewCategoryBudget,
  PeriodInput,
  ReserveMovement,
} from "@/domains/finance/types/budget.types";

export interface ReserveCover {
  coveredCents: number;
  reserveBalanceCents: number;
}

export interface BudgetRepository {
  findSettings(): Promise<BudgetSettings | null>;
  upsertPeriod(input: PeriodInput): Promise<BudgetSettings>;
  listCategories(): Promise<CategoryBudget[]>;
  upsertCategory(category: string, input: NewCategoryBudget, startMonth: string): Promise<CategoryBudget>;
  ensureDefaultBudgetCategories(): Promise<void>;
  listBudgetCategoryNames(): Promise<string[]>;
  hasBudgetCategory(name: string): Promise<boolean>;
  insertBudgetCategory(input: NewBudgetCategory): Promise<boolean>;
  recordSurplus(categoryBudgetId: string, periodMonth: string, amountCents: number): Promise<boolean>;
  coverOverspend(categoryBudgetId: string, periodMonth: string, overspendCents: number): Promise<ReserveCover>;
  coveredOverspend(periodMonth: string): Promise<Map<string, number>>;
  listReserveMovements(): Promise<ReserveMovement[]>;
  recordSurplusBatch(entries: SurplusEntry[]): Promise<void>;
  coverOverspendBatch(entries: OverspendEntry[]): Promise<void>;
}

export interface SurplusEntry {
  categoryBudgetId: string;
  periodMonth: string;
  amountCents: number;
}

export interface OverspendEntry {
  categoryBudgetId: string;
  periodMonth: string;
  overspendCents: number;
}
