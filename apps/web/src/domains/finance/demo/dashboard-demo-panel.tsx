"use client";

import { useState } from "react";
import { CommitmentsModal } from "@/domains/finance/components/commitments-modal";
import { DashboardContent } from "@/domains/finance/components/dashboard-content";
import {
  DEMO_ACCOUNTS,
  DEMO_BUDGET,
  DEMO_DASHBOARD,
  DEMO_FIRST_NAME,
  DEMO_NOW,
  DEMO_SUMMARIES,
  demoCommitmentsOf,
} from "@/domains/finance/demo/dashboard-demo-data";
import type { ModalHorizon } from "@/domains/finance/types/finance-api.types";

export default function DashboardDemoPanel() {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [horizon, setHorizon] = useState<ModalHorizon>("3m");

  return (
    <section aria-label="Painel">
      <div className="flex flex-col gap-6">
        <p
          role="note"
          className="flex flex-col gap-1 rounded-card border border-warning/30 bg-warning-soft p-4 text-sm text-warning sm:flex-row sm:items-center sm:gap-3"
        >
          <span className="w-fit rounded-full bg-warning px-3 py-0.5 text-xs font-bold text-on-primary">
            Demonstração
          </span>
          <span>
            Dados fictícios para ver o layout. Nada é salvo, enviado nem alterado. Sem API em dev:mock, as outras telas
            mostram o erro de carregamento.
          </span>
        </p>
        <DashboardContent
          dashboard={DEMO_DASHBOARD}
          startDay={DEMO_BUDGET.period.start_day}
          now={DEMO_NOW}
          firstName={DEMO_FIRST_NAME}
          accounts={{ status: "ready", data: DEMO_ACCOUNTS }}
          summaries={{ status: "ready", data: DEMO_SUMMARIES }}
          onOpenCommitments={() => setDialogOpen(true)}
        />
      </div>
      {dialogOpen ? (
        <CommitmentsModal
          state={{ status: "ready", data: demoCommitmentsOf(horizon) }}
          horizon={horizon}
          onHorizonChange={setHorizon}
          onClose={() => setDialogOpen(false)}
        />
      ) : null}
    </section>
  );
}
