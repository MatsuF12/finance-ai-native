import { RemoteView } from "@/domains/finance/components/remote-view";
import { formatBrl } from "@/domains/finance/utils/format.util";
import type { AccountProjection } from "@/domains/finance/types/finance-api.types";
import type { RemoteState } from "@/shared/types";

interface ProjectionCompositionProps {
  state: RemoteState<AccountProjection>;
}

export function ProjectionComposition({ state }: ProjectionCompositionProps) {
  return (
    <RemoteView state={state} skeletonClassName="h-24">
      {(projection) => (
        <section aria-labelledby="composition-title" className="rounded-card bg-surface-raised p-5 shadow-soft">
          <h2 id="composition-title" className="text-base font-semibold">
            Composição do saldo projetado
          </h2>
          <dl className="mt-3 flex flex-col gap-2 text-sm">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted">Saldo real</dt>
              <dd className="tabular-nums">{formatBrl(projection.real_balance)}</dd>
            </div>
            {projection.cards.map((card) => (
              <div key={card.card_id} className="flex items-center justify-between gap-3">
                <dt className="text-muted">Fatura {card.name}</dt>
                <dd className="tabular-nums">{formatBrl(card.debt)}</dd>
              </div>
            ))}
            <div className="flex items-center justify-between gap-3 border-t border-black/5 pt-2">
              <dt className="font-semibold">Saldo projetado</dt>
              <dd className="font-semibold tabular-nums">{formatBrl(projection.projected_balance)}</dd>
            </div>
          </dl>
          {projection.cards.length === 0 ? (
            <p className="mt-2 text-xs text-muted">Nenhum cartão vinculado a esta conta.</p>
          ) : null}
        </section>
      )}
    </RemoteView>
  );
}
