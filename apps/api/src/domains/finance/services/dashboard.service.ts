import type { Clock } from "@/shared/types";
import type { BudgetService, BudgetSnapshot } from "@/domains/finance/services/budget.service";
import {
  loadBudgetStates,
  spendOf,
  type CategoryState,
  type SpendMap,
} from "@/domains/finance/services/budget-state.service";
import type { AccountService } from "@/domains/finance/services/account.service";
import type { InstallmentService } from "@/domains/finance/services/installment.service";
import type { TransactionService } from "@/domains/finance/services/transaction.service";
import type { CategoryBudget, ReserveMovement } from "@/domains/finance/types/budget.types";
import type { CategoryPosition, Dashboard } from "@/domains/finance/types/dashboard.types";
import { classifyOverrun, reserveCoverOf } from "@/domains/finance/utils/budget-policy.util";
import { budgetDatesOf, budgetMonthOf, spendByCategoryMonth } from "@/domains/finance/utils/budget-period.util";
import { paceOf } from "@/domains/finance/utils/budget-pace.util";
import { overspendOf } from "@/domains/finance/utils/budget-ledger.util";
import { dailyAllowanceOf, daysLeftOf, uncoveredPurchasesOf } from "@/domains/finance/utils/daily-allowance.util";
import { daysBetween } from "@/domains/finance/utils/date.util";

export interface DashboardService {
  build(userId: string, competenceMonth: string): Promise<Dashboard>;
  budgetOverview(userId: string, competenceMonth: string): Promise<BudgetOverview>;
}

export interface BudgetOverview {
  budget: BudgetSnapshot;
  categories: CategoryPosition[];
  reserveMovements: ReserveMovement[];
}

interface DashboardServiceDeps {
  transactions: TransactionService;
  budgets: BudgetService;
  installments: InstallmentService;
  accounts: AccountService;
  clock: Clock;
}

export function createDashboardService({
  transactions,
  budgets,
  installments,
  accounts,
  clock,
}: DashboardServiceDeps): DashboardService {
  return {
    async build(userId, competenceMonth) {
      const today = clock.today();
      const budget = await budgets.get(userId);
      const period = budgetDatesOf(competenceMonth, budget.startDay);

      const [month, categories, commitments, dailyAllowanceCents] = await Promise.all([
        transactions.listByPurchasePeriod(userId, period.from, period.until),
        categoriesOf(userId, budget, competenceMonth, today),
        installments.listCommitments(userId, competenceMonth, "month", budget.startDay),
        dailyAllowanceFor({ period, today, accounts, transactions, installments, userId }),
      ]);

      const carryoverCents = sum(categories.map((position) => position.carryoverCents));
      const commitmentsCents = sum(commitments.map((installment) => installment.amountCents));

      return {
        competenceMonth,
        spendLeftCents: month.totalCents + carryoverCents + commitmentsCents,
        monthTotalCents: month.totalCents,
        carryoverCents,
        commitmentsCents,
        reserveBalanceCents: budget.reserveBalanceCents,
        dailyAllowanceCents,
        transactions: month.transactions,
        commitments,
        categories,
      };
    },
    async budgetOverview(userId, competenceMonth) {
      const today = clock.today();
      const budget = await budgets.get(userId);
      const [categories, reserveMovements] = await Promise.all([
        categoriesOf(userId, budget, competenceMonth, today),
        budgets.reserveMovements(userId),
      ]);
      return { budget, categories, reserveMovements };
    },
  };

  async function categoriesOf(
    userId: string,
    budget: BudgetSnapshot,
    competenceMonth: string,
    today: string,
  ): Promise<CategoryPosition[]> {
    const todayMonth = budgetMonthOf(today, budget.startDay);
    const lastMonth = competenceMonth > todayMonth ? competenceMonth : todayMonth;
    const period = budgetDatesOf(competenceMonth, budget.startDay);
    const [{ states, spendMap }, spentToDate, coveredByBudget] = await Promise.all([
      loadBudgetStates(userId, budget, lastMonth, transactions),
      transactions.categoryDayTotals(userId, period.from, period.until, today),
      budgets.coveredOverspend(userId, competenceMonth),
    ]);
    return positionsOf({
      states,
      competenceMonth,
      reserveBalanceCents: budget.reserveBalanceCents,
      spendMap,
      spentToDateMap: spendByCategoryMonth(spentToDate, budget.startDay),
      coveredByBudget,
      ...paceDaysOf(period, today),
    });
  }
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

function paceDaysOf(
  period: { from: string; until: string },
  today: string,
): { elapsedDays: number; totalDays: number } {
  const totalDays = daysBetween(period.from, period.until);
  const elapsedDays = Math.min(Math.max(daysBetween(period.from, today) + 1, 1), totalDays);
  return { elapsedDays, totalDays };
}

async function dailyAllowanceFor({
  period,
  today,
  userId,
  accounts,
  transactions,
  installments,
}: {
  period: { from: string; until: string };
  today: string;
  userId: string;
  accounts: AccountService;
  transactions: TransactionService;
  installments: InstallmentService;
}): Promise<number | null> {
  if (today < period.from || today >= period.until) return null;
  const [accountList, cardGroups, uncoveredInstallmentsCents] = await Promise.all([
    accounts.list(userId, null),
    transactions.cardPurchasesThrough(userId, period.from, today),
    installments.uncoveredDueThrough(userId, today),
  ]);
  return dailyAllowanceOf({
    projectedCents: sum(accountList.map((account) => account.projectedBalanceCents)),
    uncoveredCents: uncoveredPurchasesOf(cardGroups, today) + uncoveredInstallmentsCents,
    daysLeft: daysLeftOf(today, period.until),
  });
}

function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}
