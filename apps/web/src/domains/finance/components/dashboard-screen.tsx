"use client";

import { lazy, Suspense, useState } from "react";
import { CommitmentsModal } from "@/domains/finance/components/commitments-modal";
import { DashboardContent } from "@/domains/finance/components/dashboard-content";
import { RemoteView } from "@/domains/finance/components/remote-view";
import { useAccounts } from "@/domains/finance/hooks/use-accounts";
import { useBudget } from "@/domains/finance/hooks/use-budget";
import { useCommitments } from "@/domains/finance/hooks/use-commitments";
import { useDashboard } from "@/domains/finance/hooks/use-dashboard";
import { useSummaries } from "@/domains/finance/hooks/use-summaries";
import type { ModalHorizon } from "@/domains/finance/types/finance-api.types";
import { localIsoDate } from "@/domains/finance/utils/budget-period.util";
import { DashboardSkeleton } from "@/domains/finance/components/page-skeletons";
import { Skeleton } from "@/shared/ui/skeleton";

interface DashboardScreenProps {
  competenceMonth: string;
  token: string | null;
  firstName: string | null;
}

const loadDemoPanel =
  process.env.NODE_ENV === "development" && process.env.NEXT_PUBLIC_MOCK_AUTH === "1"
    ? () => import("@/domains/finance/demo/dashboard-demo-panel")
    : null;
const DemoDashboardPanel = loadDemoPanel === null ? null : lazy(loadDemoPanel);

export function DashboardScreen(props: DashboardScreenProps) {
  if (DemoDashboardPanel !== null) {
    return (
      <Suspense fallback={<Skeleton className="h-64" />}>
        <DemoDashboardPanel />
      </Suspense>
    );
  }
  return <LiveDashboardScreen {...props} />;
}

function LiveDashboardScreen({ competenceMonth, token, firstName }: DashboardScreenProps) {
  const [now] = useState(() => new Date());
  const [dialogOpen, setDialogOpen] = useState(false);
  const [horizon, setHorizon] = useState<ModalHorizon>("3m");
  const { state: dashboard, reload: reloadDashboard } = useDashboard(competenceMonth, token);
  const budget = useBudget(token);
  const { state: accounts, reload: reloadAccounts } = useAccounts(token, "");
  const summaries = useSummaries(token);
  const { state: commitments, reload: reloadCommitments } = useCommitments(competenceMonth, horizon, token, dialogOpen);
  const accountList = accounts.status === "ready" ? accounts.data : [];

  return (
    <section aria-label="Painel">
      <RemoteView state={dashboard} skeleton={<DashboardSkeleton />}>
        {(data) => (
          <RemoteView state={budget}>
            {(budgetData) => (
              <DashboardContent
                dashboard={data}
                startDay={budgetData.period.start_day}
                now={now}
                firstName={firstName}
                accounts={accounts}
                summaries={summaries}
                onOpenCommitments={() => setDialogOpen(true)}
              />
            )}
          </RemoteView>
        )}
      </RemoteView>
      {dialogOpen ? (
        <CommitmentsModal
          state={commitments}
          horizon={horizon}
          onHorizonChange={setHorizon}
          onClose={() => setDialogOpen(false)}
          writes={{
            token,
            today: localIsoDate(now),
            accounts: accountList,
            onChanged: () => {
              reloadDashboard();
              reloadCommitments();
              reloadAccounts();
            },
          }}
        />
      ) : null}
    </section>
  );
}
