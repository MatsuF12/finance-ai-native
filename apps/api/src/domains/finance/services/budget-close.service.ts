import type { Clock, Result } from "@/shared/types";
import type { BudgetService } from "@/domains/finance/services/budget.service";
import { loadBudgetStates, spendOf, type BudgetStates } from "@/domains/finance/services/budget-state.service";
import type { TransactionService } from "@/domains/finance/services/transaction.service";
import { overspendOf } from "@/domains/finance/utils/budget-ledger.util";
import { budgetMonthOf } from "@/domains/finance/utils/budget-period.util";
import { addMonths } from "@/domains/finance/utils/date.util";

export interface BudgetCloseService {
  closeAll(): Promise<Result<{ closed: number }, "close-failed">>;
}

interface BudgetCloseDeps {
  ownerIds: () => Promise<string[]>;
  budgets: BudgetService;
  transactions: TransactionService;
  clock: Clock;
}

// Writes what the dashboard only reads: window ends (FS-04) and automatic overrun debits (FS-37).
// Every write is keyed by period, so a repeated close changes nothing.
export function createBudgetCloseService({
  ownerIds,
  budgets,
  transactions,
  clock,
}: BudgetCloseDeps): BudgetCloseService {
  return {
    async closeAll() {
      try {
        const userIds = await ownerIds();
        for (const userId of userIds) await closeUser(userId);
        return { ok: true, value: { closed: userIds.length } };
      } catch (error) {
        console.error("budget close failed", error);
        return { ok: false, error: "close-failed" };
      }
    },
  };

  async function closeUser(userId: string): Promise<void> {
    const budget = await budgets.get(userId);
    const todayMonth = budgetMonthOf(clock.today(), budget.startDay);
    const loaded = await loadBudgetStates(userId, budget, todayMonth, transactions);

    for (const { budget: categoryBudget, ledger } of loaded.states) {
      for (const expiry of ledger.expiries) {
        await budgets.recordSurplus(userId, categoryBudget.id, expiry.period, expiry.cents);
      }
    }
    await settleOverruns(userId, loaded, todayMonth);
  }

  // Oldest month first, categories in order: the same order in which the dashboard used to share the reserve (FS-37).
  async function settleOverruns(userId: string, { states, spendMap }: BudgetStates, todayMonth: string): Promise<void> {
    const earliest = states.reduce(
      (first, { budget }) => (budget.startMonth < first ? budget.startMonth : first),
      todayMonth,
    );
    for (let month = earliest; month <= todayMonth; month = addMonths(month, 1)) {
      for (const { budget, ledger } of states) {
        if (budget.reserveMode !== "automatic" || month < budget.startMonth) continue;
        const amountCents = overspendOf({
          spentCents: spendOf(spendMap, budget.category, month),
          limitCents: budget.limitCents,
          carryCents: ledger.carryByMonth.get(month) ?? 0,
        });
        await budgets.coverOverspend(userId, budget.id, month, amountCents);
      }
    }
  }
}
