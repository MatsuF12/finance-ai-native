import { goalTotalsOf } from "@/domains/finance/utils/dashboard-metrics.util";
import type { DashboardCategory } from "@/domains/finance/types/finance-api.types";
import { NavIcon } from "@/shared/ui/app-shell/nav-icon";
import { Card } from "@/shared/ui/card";
import { ProgressBar } from "@/shared/ui/progress-bar";
import { formatMoney } from "@/shared/utils/format.util";

interface GoalProgressCardProps {
  categories: DashboardCategory[];
}

export function GoalProgressCard({ categories }: GoalProgressCardProps) {
  if (categories.length === 0) {
    return (
      <Card className="flex flex-col gap-2">
        <h2 className="font-headline text-base font-semibold">Defina um orçamento por categoria</h2>
        <p className="text-sm text-muted">Sem limites definidos, não há percentual para mostrar.</p>
      </Card>
    );
  }
  const { spentCents, limitCents, percent } = goalTotalsOf(categories);
  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-3">
        <h2 className="font-headline text-base font-semibold">Você usou {percent}% do orçamento</h2>
        <span
          aria-hidden="true"
          className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent shadow-soft"
        >
          <NavIcon name="bolt" className="size-4" />
        </span>
      </div>
      <ProgressBar value={percent} label="Orçamento usado" />
      <p className="text-sm font-medium tabular-nums text-muted">
        {formatMoney(spentCents)} / {formatMoney(limitCents)}
      </p>
    </Card>
  );
}
