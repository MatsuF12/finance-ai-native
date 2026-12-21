"use client";

import { useState } from "react";
import { CommitmentList } from "@/domains/finance/components/commitment-list";
import { LaunchCommitmentForm } from "@/domains/finance/components/launch-commitment-form";
import { RecurringCostForm } from "@/domains/finance/components/recurring-cost-form";
import { formatBrl } from "@/domains/finance/utils/format.util";
import type {
  AccountItem,
  CommitmentItem,
  CommitmentsBody,
  ModalHorizon,
} from "@/domains/finance/types/finance-api.types";
import type { RemoteState } from "@/shared/types";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { Sheet } from "@/shared/ui/sheet";
import { cn } from "@/shared/utils/cn.util";

export interface CommitmentWrites {
  token: string | null;
  today: string;
  accounts: AccountItem[];
  onChanged: () => void;
}

interface CommitmentsModalProps {
  state: RemoteState<CommitmentsBody>;
  horizon: ModalHorizon;
  onHorizonChange: (horizon: ModalHorizon) => void;
  onClose: () => void;
  writes?: CommitmentWrites;
}

const HORIZON_OPTIONS: { value: ModalHorizon; label: string }[] = [
  { value: "3m", label: "Próximos 3 meses" },
  { value: "all", label: "Todos" },
];

export function CommitmentsModal({ state, horizon, onHorizonChange, onClose, writes }: CommitmentsModalProps) {
  return (
    <Sheet open title="Todos os compromissos" onClose={onClose}>
      <div role="group" aria-label="Período" className="mb-4 flex gap-2">
        {HORIZON_OPTIONS.map((option) => (
          <button
            key={option.value}
            type="button"
            className={cn(
              "rounded-full px-4 py-1.5 text-sm font-medium transition-colors",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
              horizon === option.value ? "bg-ink text-on-charcoal" : "bg-surface-raised text-ink shadow-soft",
            )}
            aria-pressed={horizon === option.value}
            onClick={() => onHorizonChange(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
      <ModalBody state={state} writes={writes} />
      <div className="mt-5 flex justify-end">
        <button
          type="button"
          onClick={onClose}
          className="rounded-full bg-surface-raised px-4 py-2 text-sm font-semibold shadow-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          Fechar
        </button>
      </div>
    </Sheet>
  );
}

function ModalBody({ state, writes }: { state: RemoteState<CommitmentsBody>; writes: CommitmentWrites | undefined }) {
  if (state.status === "ready") {
    return (
      <>
        <p className="mb-3 text-sm text-muted">
          Total: <span className="font-semibold tabular-nums text-ink">{formatBrl(state.data.total)}</span>
        </p>
        {writes === undefined ? (
          <>
            <p className="mb-3 text-sm text-muted">Somente leitura: nada é lançado nem cadastrado nesta tela.</p>
            <CommitmentList items={state.data.items} emptyText="Nenhum compromisso neste período." />
          </>
        ) : (
          <CommitmentWorkspace items={state.data.items} writes={writes} />
        )}
      </>
    );
  }
  if (state.status === "error")
    return (
      <p role="alert" className="rounded-card bg-danger-soft p-4 text-sm text-danger">
        {state.message}
      </p>
    );
  if (state.status === "unauthenticated") return <p className="text-sm text-muted">Entre para ver os compromissos.</p>;
  return <p className="text-sm text-muted">Carregando compromissos…</p>;
}

function CommitmentWorkspace({ items, writes }: { items: CommitmentItem[]; writes: CommitmentWrites }) {
  const [declaring, setDeclaring] = useState(false);
  const [launchingId, setLaunchingId] = useState<string | null>(null);
  const launching = items.find((item) => item.id === launchingId && item.status === "planned") ?? null;

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-end gap-3">
        <Button
          variant="secondary"
          aria-expanded={declaring}
          aria-controls="recurring-cost-panel"
          onClick={() => setDeclaring((current) => !current)}
        >
          {declaring ? "Fechar" : "Novo custo recorrente"}
        </Button>
      </div>
      {declaring ? (
        <Card id="recurring-cost-panel" className="mb-4">
          <RecurringCostForm
            token={writes.token}
            onSaved={() => {
              setDeclaring(false);
              writes.onChanged();
            }}
          />
        </Card>
      ) : null}
      {launching === null ? null : (
        <Card className="mb-4">
          <LaunchCommitmentForm
            key={launching.id}
            commitment={launching}
            accounts={writes.accounts}
            token={writes.token}
            today={writes.today}
            onSettled={() => {
              setLaunchingId(null);
              writes.onChanged();
            }}
            onCancel={() => setLaunchingId(null)}
          />
        </Card>
      )}
      <CommitmentList
        items={items}
        emptyText="Nenhum compromisso neste período."
        renderAction={(item) =>
          item.status === "planned" ? (
            <Button
              variant="secondary"
              aria-label={`Lançar ${item.description}, parcela ${item.number} de ${item.count}`}
              onClick={() => setLaunchingId(item.id)}
            >
              Lançar
            </Button>
          ) : null
        }
      />
    </>
  );
}
