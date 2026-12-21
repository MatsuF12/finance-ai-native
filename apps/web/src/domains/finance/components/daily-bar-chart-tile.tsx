import type { DailySpend } from "@/domains/finance/utils/dashboard-metrics.util";
import { formatDayMonth } from "@/domains/finance/utils/format.util";
import { Card } from "@/shared/ui/card";
import { BarChart, type BarChartItem } from "@/shared/ui/bar-chart";
import { formatMoney } from "@/shared/utils/format.util";

interface DailyBarChartTileProps {
  days: DailySpend[];
  today: string;
}

export function DailyBarChartTile({ days, today }: DailyBarChartTileProps) {
  const items: BarChartItem[] = days.map((day) => ({
    label: formatDayMonth(day.date),
    value: day.cents,
    highlighted: day.date === today,
  }));
  const totalCents = days.reduce((total, day) => total + day.cents, 0);
  return (
    <Card className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <span className="text-xs text-muted">Gastos por dia</span>
        <p className="text-xl font-semibold tabular-nums">{formatMoney(totalCents)}</p>
        <span className="text-xs text-muted">Hoje em destaque</span>
      </div>
      <div className="overflow-x-auto">
        <BarChart items={items} label="Gastos por dia no período" />
      </div>
    </Card>
  );
}
