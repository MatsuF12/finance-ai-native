"use client";

import { useState } from "react";
import { BudgetLimitForm } from "@/domains/finance/components/budget-limit-form";
import { overrunLabel } from "@/domains/finance/utils/overrun-label.util";
import { envelopeTitleOf, spentPercentOf, type Envelope } from "@/domains/finance/utils/budget-envelope.util";
import { decimalToCents } from "@/domains/finance/utils/format.util";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { Chip } from "@/shared/ui/chip";
import { ProgressBar } from "@/shared/ui/progress-bar";
import { formatMoney } from "@/shared/utils/format.util";

interface BudgetEnvelopeProps {
  envelope: Envelope;
  token: string | null;
  onSaved: () => void;
}

export function BudgetEnvelope({ envelope, token, onSaved }: BudgetEnvelopeProps) {
  const [editing, setEditing] = useState(false);
  const name = envelopeTitleOf(envelope.category);
  const limitCents = envelope.budget === null ? 0 : decimalToCents(envelope.budget.limit);
  const spentCents = envelope.position === null ? 0 : decimalToCents(envelope.position.spent);
  const carryoverCents = envelope.position === null ? 0 : decimalToCents(envelope.position.carryover);
  const overrunCents = envelope.position === null ? 0 : decimalToCents(envelope.position.overrun.amount);

  return (
    <Card className="flex h-full flex-col gap-3 text-sm">
      <h2 className="flex items-center justify-between gap-2 font-semibold">{name}</h2>
      {envelope.budget === null ? (
        <p className="text-muted">Sem limite definido.</p>
      ) : (
        <>
          <p className="tabular-nums">
            {formatMoney(spentCents)} de {formatMoney(limitCents)}
          </p>
          <ProgressBar value={spentPercentOf(limitCents, spentCents)} label={`Gasto em ${name}`} />
          <p className="text-muted tabular-nums">
            {limitCents - spentCents >= 0
              ? `Restam ${formatMoney(limitCents - spentCents)}`
              : `Estourou ${formatMoney(spentCents - limitCents)}`}
          </p>
        </>
      )}
      {overrunCents > 0 ? (
        <OverrunRow origin={envelope.position?.overrun.origin ?? "none"} cents={overrunCents} />
      ) : null}
      {envelope.position?.pace.warning ? <PaceRow projectedCents={paceProjectedCents(envelope)} /> : null}
      {carryoverCents > 0 ? (
        <p className="text-muted">Sobra de meses anteriores: {formatMoney(carryoverCents)}</p>
      ) : null}
      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-2 text-xs text-muted">
        {envelope.budget === null ? null : <span>Janela: {envelope.budget.carryover_window_months} meses</span>}
        <Button variant="secondary" onClick={() => setEditing((current) => !current)} aria-expanded={editing}>
          {envelope.budget === null ? "Definir limite" : "Editar limite"}
        </Button>
      </div>
      {editing ? (
        <BudgetLimitForm
          envelope={envelope}
          token={token}
          onSaved={() => {
            setEditing(false);
            onSaved();
          }}
          onCancel={() => setEditing(false)}
        />
      ) : null}
    </Card>
  );
}

type OverrunOrigin = "none" | "reserve" | "reserve_awaiting_confirmation" | "main_balance";

function PaceRow({ projectedCents }: { projectedCents: number }) {
  return (
    <p className="rounded-sm bg-warning-soft p-3 text-warning">
      Ritmo atual projeta {formatMoney(projectedCents)} até o fim do período, acima do limite.
    </p>
  );
}

function paceProjectedCents(envelope: Envelope): number {
  return envelope.position === null ? 0 : decimalToCents(envelope.position.pace.projected);
}

function OverrunRow({ origin, cents }: { origin: OverrunOrigin; cents: number }) {
  const label = overrunLabel(origin);
  return (
    <div className="flex flex-col gap-2 rounded-sm bg-danger-soft p-3 text-danger">
      <div className="flex flex-wrap items-center justify-between gap-2 font-medium">
        <span>Estourou {formatMoney(cents)}</span>
        {origin === "reserve" ? <Chip label="coberto pela reserva" tone="danger" /> : null}
      </div>
      {origin !== "reserve" && label !== null ? <p className="text-xs">{label}</p> : null}
    </div>
  );
}
