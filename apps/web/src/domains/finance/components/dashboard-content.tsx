import { BudgetRingTile } from "@/domains/finance/components/budget-ring-tile";
import { DailyBarChartTile } from "@/domains/finance/components/daily-bar-chart-tile";
import { DailySpendCard } from "@/domains/finance/components/daily-spend-card";
import { EnvelopeListTile } from "@/domains/finance/components/envelope-list-tile";
import { GoalProgressCard } from "@/domains/finance/components/goal-progress-card";
import { GreetingHeadline } from "@/domains/finance/components/greeting-headline";
import { NextDueTile } from "@/domains/finance/components/next-due-tile";
import { ProjectedBalanceTile } from "@/domains/finance/components/projected-balance-tile";
import { QuickActionRow } from "@/domains/finance/components/quick-action-row";
import { RecentTransactionList } from "@/domains/finance/components/recent-transaction-list";
import { RemoteView } from "@/domains/finance/components/remote-view";
import { SummarySection } from "@/domains/finance/components/summary-section";
import { busiestCategoryOf, dailySpendOf, nextDueOf } from "@/domains/finance/utils/dashboard-metrics.util";
import { budgetPeriodOf, localIsoDate } from "@/domains/finance/utils/budget-period.util";
import type { AccountItem, DashboardBody, SummaryItem } from "@/domains/finance/types/finance-api.types";
import type { RemoteState } from "@/shared/types";

interface DashboardContentProps {
  dashboard: DashboardBody;
  startDay: number;
  now: Date;
  firstName: string | null;
  accounts: RemoteState<AccountItem[]>;
  summaries: RemoteState<SummaryItem[]>;
  onOpenCommitments: () => void;
}

export function DashboardContent({
  dashboard,
  startDay,
  now,
  firstName,
  accounts,
  summaries,
  onOpenCommitments,
}: DashboardContentProps) {
  const today = localIsoDate(now);
  const period = budgetPeriodOf(today, startDay);
  return (
    <div className="flex flex-col gap-6">
      <div className="stagger grid gap-4 md:grid-cols-2">
        <div className="md:col-span-2">
          <GreetingHeadline now={now} firstName={firstName} />
        </div>
        <GoalProgressCard categories={dashboard.categories} />
        <RemoteView state={accounts} skeletonClassName="h-[142px]">
          {(list) => <ProjectedBalanceTile accounts={list} />}
        </RemoteView>
        <div className="md:col-span-2">
          <RemoteView state={accounts} skeletonClassName="h-[128px]">
            {(list) => <DailySpendCard accounts={list} dashboard={dashboard} period={period} today={today} />}
          </RemoteView>
        </div>
        <div className="md:col-span-2">
          <QuickActionRow />
        </div>
      </div>
      <SummarySection summaries={summaries}>
        <BudgetRingTile category={busiestCategoryOf(dashboard.categories)} />
        <EnvelopeListTile categories={dashboard.categories} />
        <DailyBarChartTile days={dailySpendOf(dashboard.transactions, period.from, today)} today={today} />
        <NextDueTile commitment={nextDueOf(dashboard.commitments, today)} today={today} onOpenAll={onOpenCommitments} />
      </SummarySection>
      <RecentTransactionList transactions={dashboard.transactions} />
    </div>
  );
}
