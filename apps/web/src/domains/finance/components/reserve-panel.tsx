import { RemoteView } from "@/domains/finance/components/remote-view";
import { envelopeTitleOf } from "@/domains/finance/utils/budget-envelope.util";
import { decimalToCents } from "@/domains/finance/utils/format.util";
import type { ReserveMovementItem, ReserveMovementsBody } from "@/domains/finance/types/finance-api.types";
import type { RemoteState } from "@/shared/types";
import { DarkTile } from "@/shared/ui/dark-tile";
import { formatMoney, formatMonth } from "@/shared/utils/format.util";

interface ReservePanelProps {
  state: RemoteState<ReserveMovementsBody>;
}

export function ReservePanel({ state }: ReservePanelProps) {
  return (
    <RemoteView state={state} skeletonClassName="h-40">
      {(body) => {
        const balanceCents = decimalToCents(body.reserve_balance);
        return (
          <DarkTile aria-label="Reserva central" className="grid gap-4 p-6 lg:grid-cols-12 lg:items-center">
            <div className="flex flex-col gap-1.5 lg:col-span-8">
              <h2 className="text-base font-semibold">Reserva central</h2>
              <p className="text-sm text-on-charcoal-muted">
                {balanceCents === 0
                  ? "Reserva vazia. Estouros usam o saldo do mês e geram alerta."
                  : "Estouros cobertos pela reserva aparecem no envelope."}
              </p>
            </div>
            <p className="text-3xl font-semibold tabular-nums lg:col-span-4 lg:text-right">
              {formatMoney(balanceCents)}
            </p>
            {body.movements.length === 0 ? null : <MovementList movements={body.movements} />}
          </DarkTile>
        );
      }}
    </RemoteView>
  );
}

function MovementList({ movements }: { movements: ReserveMovementItem[] }) {
  return (
    <section aria-labelledby="reserve-movements-title" className="flex flex-col gap-2 lg:col-span-12">
      <h3 id="reserve-movements-title" className="text-sm font-medium text-on-charcoal-muted">
        Uso da reserva central
      </h3>
      <ul className="flex flex-col divide-y divide-white/10 text-sm">
        {movements.map((movement) => (
          <li key={movement.id} className="flex items-center justify-between gap-3 py-2">
            <span className="flex min-w-0 flex-col">
              <span className="truncate">
                {movement.type === "surplus_inflow" ? "Sobra entrou na reserva" : "Estouro coberto pela reserva"}
              </span>
              <span className="text-xs text-on-charcoal-muted">
                {envelopeTitleOf(movement.category)} · {formatMonth(new Date(`${movement.period_month}T00:00:00`))}
              </span>
            </span>
            <span className="shrink-0 tabular-nums">
              {movement.type === "surplus_inflow" ? "+" : "-"}
              {formatMoney(decimalToCents(movement.amount))}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
