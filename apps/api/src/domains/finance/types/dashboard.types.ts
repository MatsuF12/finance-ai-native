import type { OverrunOrigin } from "@/domains/finance/utils/budget-policy.util";
import type { Installment } from "@/domains/finance/types/installment.types";
import type { Transaction } from "@/domains/finance/types/transaction.types";
import type { CategoryName } from "@/domains/finance/types/category.types";

export interface CategoryPosition {
  category: CategoryName;
  limitCents: number;
  carryoverCents: number;
  spentCents: number;
  availableCents: number;
  remainingCents: number;
  overrun: { amountCents: number; origin: OverrunOrigin; alert: boolean };
  pace: {
    spentToDateCents: number;
    elapsedDays: number;
    totalDays: number;
    projectedCents: number;
    warning: boolean;
  };
}

export interface Dashboard {
  competenceMonth: string;
  spendLeftCents: number;
  monthTotalCents: number;
  carryoverCents: number;
  commitmentsCents: number;
  reserveBalanceCents: number;
  transactions: Transaction[];
  commitments: Installment[];
  categories: CategoryPosition[];
}
