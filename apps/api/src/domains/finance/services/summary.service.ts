import type { Clock, Result } from "@/shared/types";
import type { BudgetService } from "@/domains/finance/services/budget.service";
import type { DashboardService } from "@/domains/finance/services/dashboard.service";
import { failureReason, runPerUser, type CronRunReport } from "@/domains/finance/services/cron-run.service";
import type { SummaryRepository } from "@/domains/finance/ports/summary-repository.port";
import type { FinancialSummary } from "@/domains/finance/types/summary.types";
import { budgetMonthOf } from "@/domains/finance/utils/budget-period.util";

export interface SummaryService {
  generateAll(): Promise<Result<CronRunReport, "summary-failed">>;
  list(userId: string): Promise<FinancialSummary[]>;
}

interface SummaryServiceDeps {
  ownerIds: () => Promise<string[]>;
  summariesFor: (userId: string) => SummaryRepository;
  budgets: BudgetService;
  dashboard: DashboardService;
  clock: Clock;
}

export function createSummaryService({
  ownerIds,
  summariesFor,
  budgets,
  dashboard,
  clock,
}: SummaryServiceDeps): SummaryService {
  return {
    async generateAll() {
      let userIds: string[];
      try {
        userIds = await ownerIds();
      } catch (error) {
        console.error(
          JSON.stringify({ message: "summary generation could not list users", reason: failureReason(error) }),
        );
        return { ok: false, error: "summary-failed" };
      }
      const report = await runPerUser({ job: "summary generation", userIds, work: generateFor });
      return { ok: true, value: report };
    },
    list: (userId) => summariesFor(userId).list(),
  };

  async function generateFor(userId: string): Promise<void> {
    const summaryDate = clock.today();
    const budget = await budgets.get(userId);
    const competenceMonth = budgetMonthOf(summaryDate, budget.startDay);
    const figures = await dashboard.build(userId, competenceMonth);
    await summariesFor(userId).insertForDay({
      summaryDate,
      competenceMonth,
      spendLeftCents: figures.spendLeftCents,
      monthTotalCents: figures.monthTotalCents,
      commitmentsCents: figures.commitmentsCents,
      reserveBalanceCents: figures.reserveBalanceCents,
    });
  }
}
