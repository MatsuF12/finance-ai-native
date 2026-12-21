import type { Clock, Result } from "@/shared/types";
import type { OverspendEntry, SurplusEntry } from "@/domains/finance/ports/budget-repository.port";
import type { BudgetService } from "@/domains/finance/services/budget.service";
import { loadBudgetStates, spendOf, type BudgetStates } from "@/domains/finance/services/budget-state.service";
import { failureReason, runPerUser, type CronRunReport } from "@/domains/finance/services/cron-run.service";
import type { TransactionService } from "@/domains/finance/services/transaction.service";
import { overspendOf } from "@/domains/finance/utils/budget-ledger.util";
import { budgetMonthOf } from "@/domains/finance/utils/budget-period.util";
import { addMonths } from "@/domains/finance/utils/date.util";

export interface BudgetCloseService {
  closeAll(): Promise<Result<CronRunReport, "close-failed">>;
}

interface BudgetCloseDeps {
  ownerIds: () => Promise<string[]>;
  budgets: BudgetService;
  transactions: TransactionService;
  clock: Clock;
}

export function createBudgetCloseService({
  ownerIds,
  budgets,
  transactions,
  clock,
}: BudgetCloseDeps): BudgetCloseService {
  return {
    async closeAll() {
      let userIds: string[];
      try {
        userIds = await ownerIds();
      } catch (error) {
        console.error(JSON.stringify({ message: "budget close could not list users", reason: failureReason(error) }));
        return { ok: false, error: "close-failed" };
      }
      const report = await runPerUser({ job: "budget close", userIds, work: closeUser });
      return { ok: true, value: report };
    },
  };

  async function closeUser(userId: string): Promise<void> {
    const budget = await budgets.get(userId);
    const todayMonth = budgetMonthOf(clock.today(), budget.startDay);
    const loaded = await loadBudgetStates(userId, budget, todayMonth, transactions);

    const surplus: SurplusEntry[] = loaded.states.flatMap(({ budget: categoryBudget, ledger }) =>
      ledger.expiries.map((expiry) => ({
        categoryBudgetId: categoryBudget.id,
        periodMonth: expiry.period,
        amountCents: expiry.cents,
      })),
    );
    await budgets.recordSurplusBatch(userId, surplus);
    await settleOverruns(userId, loaded, todayMonth);
  }

  async function settleOverruns(userId: string, { states, spendMap }: BudgetStates, todayMonth: string): Promise<void> {
    const earliest = states.reduce(
      (first, { budget }) => (budget.startMonth < first ? budget.startMonth : first),
      todayMonth,
    );
    const entries: OverspendEntry[] = [];
    for (let month = earliest; month <= todayMonth; month = addMonths(month, 1)) {
      for (const { budget, ledger } of states) {
        if (budget.reserveMode !== "automatic" || month < budget.startMonth) continue;
        entries.push({
          categoryBudgetId: budget.id,
          periodMonth: month,
          overspendCents: overspendOf({
            spentCents: spendOf(spendMap, budget.category, month),
            limitCents: budget.limitCents,
            carryCents: ledger.carryByMonth.get(month) ?? 0,
          }),
        });
      }
    }
    await budgets.coverOverspendBatch(userId, entries);
  }
}
