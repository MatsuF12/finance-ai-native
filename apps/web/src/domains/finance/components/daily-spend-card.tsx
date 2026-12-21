import { daysBetween, type BudgetPeriod } from "@/domains/finance/utils/budget-period.util";
import { formatBrl } from "@/domains/finance/utils/format.util";
import type { AccountItem, DashboardBody } from "@/domains/finance/types/finance-api.types";
import { Card } from "@/shared/ui/card";
import { cn } from "@/shared/utils/cn.util";

interface DailySpendCardProps {
  accounts: AccountItem[];
  dashboard: DashboardBody;
  period: BudgetPeriod;
  today: string;
}

export function DailySpendCard({ accounts, dashboard, period, today }: DailySpendCardProps) {
  if (accounts.length === 0) {
    return (
      <Card className="flex flex-col gap-2">
        <h2 className="text-base font-semibold">Quanto posso gastar hoje?</h2>
        <p className="text-sm text-muted">Cadastre uma conta para ver quanto pode gastar hoje.</p>
      </Card>
    );
  }

  const daysRemaining = daysBetween(today, period.until);
  const dailyAllowance = dashboard.daily_allowance;
  if (dailyAllowance === null) {
    return (
      <Card className="flex flex-col gap-2">
        <h2 className="text-base font-semibold">Quanto posso gastar hoje?</h2>
        <p className="text-sm text-muted">Disponível apenas no período atual.</p>
      </Card>
    );
  }

  const negative = dailyAllowance.startsWith("-");
  return (
    <Card className="flex flex-col gap-1">
      <h2 className="text-base font-semibold">Quanto posso gastar hoje?</h2>
      <p className={cn("text-3xl font-semibold tabular-nums", negative && "text-danger")}>
        {formatBrl(dailyAllowance)}
      </p>
      {negative ? <p className="text-sm font-medium text-danger">Acima do disponível</p> : null}
      <p className="text-sm tabular-nums text-muted">
        Restante do mês {formatBrl(dashboard.spend_left)} em {daysRemaining} {daysRemaining === 1 ? "dia" : "dias"}
      </p>
    </Card>
  );
}
