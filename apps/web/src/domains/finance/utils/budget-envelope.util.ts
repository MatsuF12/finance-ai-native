import type { BudgetCategory, DashboardCategory } from "@/domains/finance/types/finance-api.types";
import { CATEGORY_OPTIONS, categoryLabel, type CategoryName } from "@/domains/finance/utils/category-label.util";

export type EnvelopeName = string;

export interface Envelope {
  category: EnvelopeName;
  budget: BudgetCategory | null;
  position: DashboardCategory | null;
}

export function envelopesOf(
  names: readonly EnvelopeName[],
  budgets: BudgetCategory[],
  positions: DashboardCategory[],
): Envelope[] {
  return names.map((category) => ({
    category,
    budget: budgets.find((item) => item.category === category) ?? null,
    position: positions.find((item) => item.category === category) ?? null,
  }));
}

export function envelopeTitleOf(category: EnvelopeName): string {
  return isKnownCategory(category) ? categoryLabel(category) : category;
}

function isKnownCategory(category: EnvelopeName): category is CategoryName {
  return (CATEGORY_OPTIONS as readonly string[]).includes(category);
}

export function spentPercentOf(limitCents: number, spentCents: number): number {
  if (limitCents <= 0) return 0;
  return Math.min((spentCents / limitCents) * 100, 100);
}