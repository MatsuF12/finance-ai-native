import { decimalToCents, formatDayMonth } from "@/domains/finance/utils/format.util";
import type { DashboardTransaction } from "@/domains/finance/types/finance-api.types";
import { NavIcon } from "@/shared/ui/app-shell/nav-icon";
import type { NavIconName } from "@/shared/ui/app-shell/nav-items.config";
import { Card } from "@/shared/ui/card";
import { cn } from "@/shared/utils/cn.util";
import { formatMoney } from "@/shared/utils/format.util";

interface RecentTransactionListProps {
  transactions: DashboardTransaction[];
}

export function RecentTransactionList({ transactions }: RecentTransactionListProps) {
  const recent = [...transactions]
    .sort((a, b) => b.purchase_date.localeCompare(a.purchase_date))
    .slice(0, RECENT_LIMIT);
  return (
    <section aria-labelledby="recent-title" className="flex flex-col gap-3">
      <h2 id="recent-title" className="text-lg font-semibold">
        Lançamentos recentes
      </h2>
      <Card>
        {recent.length === 0 ? <p className="text-sm text-muted">Nenhum lançamento neste mês.</p> : null}
        <ul className="stagger divide-y divide-black/5">
          {recent.map((transaction) => {
            const cents = decimalToCents(transaction.amount);
            return (
              <li key={transaction.id} className="flex items-center justify-between gap-3 py-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    aria-hidden="true"
                    className="flex size-9 shrink-0 items-center justify-center rounded-full bg-surface"
                  >
                    <NavIcon name={ORIGIN_ICONS[transaction.origin]} className="size-4" />
                  </span>
                  <div className="flex min-w-0 flex-col">
                    <span className="truncate text-sm font-medium">{transaction.description}</span>
                    <span className="text-xs text-muted">
                      {ORIGIN_LABELS[transaction.origin]} · {formatDayMonth(transaction.purchase_date)}
                    </span>
                  </div>
                </div>
                <span className={cn("shrink-0 text-sm font-medium tabular-nums", amountTone(cents))}>
                  {formatMoney(cents)}
                </span>
              </li>
            );
          })}
        </ul>
      </Card>
    </section>
  );
}

function amountTone(cents: number): string {
  return cents < 0 ? "text-danger" : "text-success";
}

const RECENT_LIMIT = 4;

const ORIGIN_LABELS: Record<DashboardTransaction["origin"], string> = {
  MANUAL: "Manual",
  PDF: "PDF",
};

const ORIGIN_ICONS: Record<DashboardTransaction["origin"], NavIconName> = {
  MANUAL: "pencil",
  PDF: "upload",
};
