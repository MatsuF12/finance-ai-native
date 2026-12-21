import { usedPercentOf } from "@/domains/finance/utils/dashboard-metrics.util";
import { categoryLabel } from "@/domains/finance/utils/category-label.util";
import { decimalToCents } from "@/domains/finance/utils/format.util";
import type { DashboardCategory } from "@/domains/finance/types/finance-api.types";
import { Card } from "@/shared/ui/card";
import { RingChart } from "@/shared/ui/ring-chart";
import { formatMoney } from "@/shared/utils/format.util";

interface BudgetRingTileProps {
  category: DashboardCategory | undefined;
}

export function BudgetRingTile({ category }: BudgetRingTileProps) {
  if (category === undefined) {
    return (
      <Card>
        <span className="text-xs text-muted">Orçamento</span>
        <p className="text-sm text-muted">Nenhum orçamento definido.</p>
      </Card>
    );
  }
  const percent = usedPercentOf(category);
  const name = categoryLabel(category.category);
  return (
    <Card className="flex items-center gap-4">
      <RingChart
        percent={percent}
        label={`Orçamento de ${name}`}
        size={72}
        strokeWidth={8}
        tooltip={`${name}: ${formatMoney(decimalToCents(category.spent))} de ${formatMoney(decimalToCents(category.limit))}, ${percent}% consumido`}
      />
      <div className="flex flex-col gap-1">
        <span className="text-xs text-muted">Orçamento</span>
        <p className="text-sm font-medium tabular-nums">
          {name} {formatMoney(decimalToCents(category.spent))} de {formatMoney(decimalToCents(category.limit))}
        </p>
        <span className="text-xs tabular-nums text-muted">{percent}% consumido</span>
      </div>
    </Card>
  );
}
