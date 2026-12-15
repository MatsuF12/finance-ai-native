"use client";

import { useState } from "react";
import { CommitmentsModal } from "@/domains/finance/components/commitments-modal";
import { DashboardContent } from "@/domains/finance/components/dashboard-content";
import { SummaryList } from "@/domains/finance/components/summary-list";
import { useCommitments } from "@/domains/finance/hooks/use-commitments";
import { useDashboard } from "@/domains/finance/hooks/use-dashboard";
import { useSummaries } from "@/domains/finance/hooks/use-summaries";
import type { DashboardBody, ModalHorizon } from "@/domains/finance/types/finance-api.types";
import type { RemoteState } from "@/shared/types";

interface DashboardScreenProps {
  competenceMonth: string;
  token: string | null;
}

export function DashboardScreen({ competenceMonth, token }: DashboardScreenProps) {
  const dashboard = useDashboard(competenceMonth, token);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [horizon, setHorizon] = useState<ModalHorizon>("3m");
  const commitments = useCommitments(competenceMonth, horizon, token, dialogOpen);
  const summaries = useSummaries(token);

  return (
    <section aria-labelledby="dashboard-title">
      <h1 id="dashboard-title">Painel</h1>
      <DashboardStateView state={dashboard} onOpenCommitments={() => setDialogOpen(true)} />
      {summaries.status === "ready" ? <SummaryList items={summaries.data} /> : null}
      {dialogOpen ? (
        <CommitmentsModal
          state={commitments}
          horizon={horizon}
          onHorizonChange={setHorizon}
          onClose={() => setDialogOpen(false)}
        />
      ) : null}
    </section>
  );
}

interface DashboardStateViewProps {
  state: RemoteState<DashboardBody>;
  onOpenCommitments: () => void;
}

function DashboardStateView({ state, onOpenCommitments }: DashboardStateViewProps) {
  switch (state.status) {
    case "ready":
      return <DashboardContent dashboard={state.data} onOpenCommitments={onOpenCommitments} />;
    case "loading":
      return <p>Carregando painel…</p>;
    case "unauthenticated":
      return <p>Entre para ver seu painel.</p>;
    case "error":
      return <p role="alert">{state.message}</p>;
  }
}
