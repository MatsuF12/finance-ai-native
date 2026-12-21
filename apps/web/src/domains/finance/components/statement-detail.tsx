import type { CardPurchase } from "@/domains/finance/types/finance-api.types";
import { decimalToCents, formatDayMonth } from "@/domains/finance/utils/format.util";
import { formatMoney } from "@/shared/utils/format.util";

interface StatementDetailProps {
  purchases: CardPurchase[];
}

export function StatementDetail({ purchases }: StatementDetailProps) {
  if (purchases.length === 0) return <p className="text-sm text-muted">Nenhuma compra neste ciclo.</p>;
  const totalCents = purchases.reduce((total, purchase) => total + decimalToCents(purchase.amount), 0);
  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-col divide-y divide-black/5 text-sm">
        {purchases.map((purchase) => (
          <li key={purchase.id} className="flex items-center justify-between gap-3 py-2">
            <span className="flex min-w-0 flex-col">
              <span className="truncate font-medium">{purchase.description}</span>
              <span className="text-xs text-muted tabular-nums">{formatDayMonth(purchase.purchase_date)}</span>
            </span>
            <span className="shrink-0 tabular-nums">{formatMoney(decimalToCents(purchase.amount))}</span>
          </li>
        ))}
      </ul>
      <p className="flex items-center justify-between border-t border-black/5 pt-3 text-sm font-semibold">
        <span>Total da fatura</span>
        <span className="tabular-nums">{formatMoney(totalCents)}</span>
      </p>
    </div>
  );
}
