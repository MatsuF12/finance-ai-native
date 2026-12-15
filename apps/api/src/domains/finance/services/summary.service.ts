import type { Clock, Result } from "@/shared/types";
import type { DashboardService } from "@/domains/finance/services/dashboard.service";
import type { SummaryRepository } from "@/domains/finance/ports/summary-repository.port";
import type { FinancialSummary } from "@/domains/finance/types/summary.types";
import { firstOfMonth } from "@/domains/finance/utils/date.util";

export interface SummaryService {
  // One summary per user and day, read from the dashboard figures (FS-22). A repeated run changes nothing.
  generateAll(): Promise<Result<{ generated: number }, "summary-failed">>;
  list(userId: string): Promise<FinancialSummary[]>;
}

interface SummaryServiceDeps {
  ownerIds: () => Promise<string[]>;
  summariesFor: (userId: string) => SummaryRepository;
  dashboard: DashboardService;
  clock: Clock;
}

// In-app only (ADR-024): the summary is stored and listed, and no outbound message is sent.
export function createSummaryService({ ownerIds, summariesFor, dashboard, clock }: SummaryServiceDeps): SummaryService {
  return {
    async generateAll() {
      try {
        const userIds = await ownerIds();
        for (const userId of userIds) await generateFor(userId);
        return { ok: true, value: { generated: userIds.length } };
      } catch (error) {
        console.error("summary generation failed", error);
        return { ok: false, error: "summary-failed" };
      }
    },
    list: (userId) => summariesFor(userId).list(),
  };

  async function generateFor(userId: string): Promise<void> {
    const summaryDate = clock.today();
    const competenceMonth = firstOfMonth(summaryDate);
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
