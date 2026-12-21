"use client";

import { useState } from "react";
import { InstallmentPlanForm } from "@/domains/finance/components/installment-plan-form";
import { installmentStatusLabel } from "@/domains/finance/utils/installment-status.util";
import type { InstallmentGroup } from "@/domains/finance/types/finance-api.types";
import { decimalToCents, formatDayMonth } from "@/domains/finance/utils/format.util";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { Chip } from "@/shared/ui/chip";
import { EmptyState } from "@/shared/ui/empty-state";
import { formatMoney } from "@/shared/utils/format.util";

interface InstallmentSectionProps {
  cardId: string;
  groups: InstallmentGroup[];
  token: string | null;
  onChanged: () => void;
}

export function InstallmentSection({ cardId, groups, token, onChanged }: InstallmentSectionProps) {
  const [declaring, setDeclaring] = useState(false);
  return (
    <section aria-labelledby="installments-title" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="installments-title" className="text-base font-semibold">
          Parcelamentos
        </h2>
        <Button
          variant="secondary"
          aria-expanded={declaring}
          aria-controls="new-installment-panel"
          onClick={() => setDeclaring((current) => !current)}
        >
          {declaring ? "Fechar" : "Novo parcelamento"}
        </Button>
      </div>
      {declaring ? (
        <Card id="new-installment-panel">
          <InstallmentPlanForm
            cardId={cardId}
            token={token}
            onSaved={() => {
              onChanged();
              setDeclaring(false);
            }}
          />
        </Card>
      ) : null}
      {groups.length === 0 ? (
        <EmptyState
          title="Nenhum parcelamento neste cartão"
          description="Declare uma compra parcelada para ver as parcelas futuras nos compromissos."
        />
      ) : (
        <ul className="flex flex-col gap-3">
          {groups.map((group) => (
            <li key={group.plan_id}>
              <InstallmentGroupRow group={group} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function InstallmentGroupRow({ group }: { group: InstallmentGroup }) {
  const nextDue = group.next_due_date === null ? "nenhuma em aberto" : formatDayMonth(group.next_due_date);
  return (
    <details className="rounded-card bg-surface-raised shadow-soft">
      <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-3 p-4 text-sm">
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="truncate font-semibold">{group.description}</span>
          <span className="text-xs text-muted">
            {group.paid_count} de {group.count} pagas · próxima: {nextDue}
          </span>
        </span>
        <span className="flex flex-col items-end tabular-nums">
          <span className="font-semibold">{formatMoney(decimalToCents(group.remaining))}</span>
          <span className="text-xs text-muted">em aberto de {formatMoney(decimalToCents(group.total))}</span>
        </span>
      </summary>
      <ul className="flex flex-col divide-y divide-black/5 px-4 pb-4 text-sm">
        {group.installments.map((installment) => (
          <li key={installment.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <span className="tabular-nums">
              {installment.number} de {group.count} · {formatDayMonth(installment.planned_date)}
            </span>
            <span className="flex flex-wrap items-center gap-2">
              <Chip
                label={installmentStatusLabel(installment.status)}
                tone={installment.status === "orphan" ? "warning" : "neutral"}
              />
              {installment.actual_date === null ? null : (
                <span className="text-xs text-muted">Paga em {formatDayMonth(installment.actual_date)}</span>
              )}
              <span className="tabular-nums">{formatMoney(decimalToCents(installment.amount))}</span>
            </span>
          </li>
        ))}
      </ul>
    </details>
  );
}
