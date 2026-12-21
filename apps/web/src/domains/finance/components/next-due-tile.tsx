import { daysBetween } from "@/domains/finance/utils/budget-period.util";
import { decimalToCents } from "@/domains/finance/utils/format.util";
import type { CommitmentItem } from "@/domains/finance/types/finance-api.types";
import { DarkTile } from "@/shared/ui/dark-tile";
import { formatMoney } from "@/shared/utils/format.util";

interface NextDueTileProps {
  commitment: CommitmentItem | undefined;
  today: string;
  onOpenAll: () => void;
}

export function NextDueTile({ commitment, today, onOpenAll }: NextDueTileProps) {
  return (
    <DarkTile className="flex items-center justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-1">
        <span className="text-xs text-on-charcoal-muted">Próximo vencimento</span>
        {commitment === undefined ? (
          <p className="text-sm text-on-charcoal-muted">Nenhum vencimento neste mês.</p>
        ) : (
          <p className="text-sm font-medium">
            {commitment.description} {dueText(daysBetween(today, commitment.planned_date))}
          </p>
        )}
        <button type="button" onClick={onOpenAll} className="self-start text-xs underline underline-offset-2">
          Ver todos
        </button>
      </div>
      {commitment === undefined ? null : (
        <span className="shrink-0 text-xl font-semibold tabular-nums">
          {formatMoney(Math.abs(decimalToCents(commitment.amount)))}
        </span>
      )}
    </DarkTile>
  );
}

function dueText(days: number): string {
  if (days === 0) return "vence hoje";
  if (days === 1) return "vence amanhã";
  return `vence em ${days} dias`;
}
