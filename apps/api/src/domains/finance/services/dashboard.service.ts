import type { Clock } from "@/shared/types";
import type { BudgetService } from "@/domains/finance/services/budget.service";
import {
  loadBudgetStates,
  spendOf,
  type CategoryState,
  type SpendMap,
} from "@/domains/finance/services/budget-state.service";
import type { InstallmentService } from "@/domains/finance/services/installment.service";
import type { TransactionService } from "@/domains/finance/services/transaction.service";
import type { CategoryBudget } from "@/domains/finance/types/budget.types";
import type { CategoryPosition, Dashboard } from "@/domains/finance/types/dashboard.types";
import { classifyOverrun, reserveCoverOf } from "@/domains/finance/utils/budget-policy.util";
import { budgetDatesOf, budgetMonthOf, spendByCategoryMonth } from "@/domains/finance/utils/budget-period.util";
import { paceOf } from "@/domains/finance/utils/budget-pace.util";
import { overspendOf } from "@/domains/finance/utils/budget-ledger.util";
import { daysBetween } from "@/domains/finance/utils/date.util";

export interface DashboardService {
  build(userId: string, competenceMonth: string): Promise<Dashboard>;
}

interface DashboardServiceDeps {
  transactions: TransactionService;
  budgets: BudgetService;
  installments: InstallmentService;
  clock: Clock;
}

// Read only (FS-07): everything is recalculated from stored rows on each read. The window ends and the overrun debits
// are written by the budget close (FS-04, FS-37). Until the next close, the overrun origin shows what that close records.
export function createDashboardService({
  transactions,
  budgets,
  installments,
  clock,
}: DashboardServiceDeps): DashboardService {
  return {
    async build(userId, competenceMonth) {
      const today = clock.today();
      const budget = await budgets.get(userId);
      const todayMonth = budgetMonthOf(today, budget.startDay);
      const lastMonth = competenceMonth > todayMonth ? competenceMonth : todayMonth;
      const period = budgetDatesOf(competenceMonth, budget.startDay);

      const [month, { states, spendMap }, spentToDate, commitments, coveredByBudget] = await Promise.all([
        transactions.listByCompetenceMonth(userId, competenceMonth),
        loadBudgetStates(userId, budget, lastMonth, transactions),
        transactions.categoryDayTotals(userId, period.from, period.until, today),
        installments.listCommitments(userId, competenceMonth, "month"),
        budgets.coveredOverspend(userId, competenceMonth),
      ]);

      const categories = positionsOf({
        states,
        competenceMonth,
        reserveBalanceCents: budget.reserveBalanceCents,
        spendMap,
        spentToDateMap: spendByCategoryMonth(spentToDate, budget.startDay),
        coveredByBudget,
        ...paceDaysOf(period, today),
      });
      const carryoverCents = sum(categories.map((position) => position.carryoverCents));
      const commitmentsCents = sum(commitments.map((installment) => installment.amountCents));

      return {
        competenceMonth,
        spendLeftCents: month.totalCents + carryoverCents + commitmentsCents,
        monthTotalCents: month.totalCents,
        carryoverCents,
        commitmentsCents,
        reserveBalanceCents: budget.reserveBalanceCents,
        transactions: month.transactions,
        commitments,
        categories,
      };
    },
  };
}

interface PositionsInput {
  states: CategoryState[];
  competenceMonth: string;
  reserveBalanceCents: number;
  spendMap: SpendMap;
  spentToDateMap: SpendMap;
  coveredByBudget: Map<string, number>;
  elapsedDays: number;
  totalDays: number;
}

// Categories are read in order, so the reserve is shared out the same way the close shares it (FS-37).
function positionsOf(input: PositionsInput): CategoryPosition[] {
  const categories: CategoryPosition[] = [];
  let reserveCents = input.reserveBalanceCents;

  for (const { budget, ledger } of input.states) {
    const carryoverCents = ledger.carryByMonth.get(input.competenceMonth) ?? 0;
    const spentCents = spendOf(input.spendMap, budget.category, input.competenceMonth);
    const availableCents = budget.limitCents + carryoverCents;
    const amountCents = overspendOf({ spentCents, limitCents: budget.limitCents, carryCents: carryoverCents });

    const cover = coverOf(budget, amountCents, reserveCents, input.coveredByBudget.get(budget.id) ?? 0);
    reserveCents = cover.reserveCents;

    categories.push({
      category: budget.category,
      limitCents: budget.limitCents,
      carryoverCents,
      spentCents,
      availableCents,
      remainingCents: availableCents - spentCents,
      overrun: classifyOverrun({ amountCents, reserveCoverCents: cover.coveredCents, reserveMode: budget.reserveMode }),
      pace: paceOf({
        limitCents: budget.limitCents,
        spentToDateCents: spendOf(input.spentToDateMap, budget.category, input.competenceMonth),
        elapsedDays: input.elapsedDays,
        totalDays: input.totalDays,
      }),
    });
  }
  return categories;
}

// In-memory copy of the close's rule: the share the next close records, from the stored reserve. Nothing is written.
function coverOf(
  budget: CategoryBudget,
  amountCents: number,
  reserveCents: number,
  alreadyCoveredCents: number,
): { coveredCents: number; reserveCents: number } {
  if (budget.reserveMode === "confirmation") {
    return { coveredCents: Math.min(reserveCents, amountCents), reserveCents };
  }
  const cover = reserveCoverOf({ reserveCents, alreadyCoveredCents, overspendCents: amountCents });
  return { coveredCents: cover.coveredCents, reserveCents: reserveCents - cover.deltaCents };
}

// Pace counts days from the start of the budget period, not from day 1 (decision 2026-12-11 00:52).
function paceDaysOf(
  period: { from: string; until: string },
  today: string,
): { elapsedDays: number; totalDays: number } {
  const totalDays = daysBetween(period.from, period.until);
  const elapsedDays = Math.min(Math.max(daysBetween(period.from, today) + 1, 1), totalDays);
  return { elapsedDays, totalDays };
}

function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}
