import type { AccountItem, CardItem, TransactionItem } from "@/domains/finance/types/finance-api.types";
import { decimalToCents, formatDayMonth } from "@/domains/finance/utils/format.util";
import { categoryTextOf, sourceLabelOf, typeLabelOf } from "@/domains/finance/utils/transaction-list.util";
import { Button } from "@/shared/ui/button";
import { EmptyState } from "@/shared/ui/empty-state";
import { cn } from "@/shared/utils/cn.util";
import { formatMoney } from "@/shared/utils/format.util";

interface TransactionListProps {
  transactions: TransactionItem[];
  monthCount: number;
  spendTotal: string;
  accounts: AccountItem[];
  cards: CardItem[];
  onLaunch: () => void;
}

export function TransactionList({
  transactions,
  monthCount,
  spendTotal,
  accounts,
  cards,
  onLaunch,
}: TransactionListProps) {
  return (
    <section aria-labelledby="transactions-list-title" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="transactions-list-title" className="text-base font-semibold">
          Movimentos do mês
        </h2>
        <p className="text-sm text-muted">
          Gastos do mês:{" "}
          <span className="font-medium tabular-nums text-ink">{formatMoney(decimalToCents(spendTotal))}</span>
        </p>
      </div>
      {monthCount === 0 ? (
        <EmptyState
          title="Nenhum lançamento neste mês"
          description="Lance uma compra ou importe um extrato em PDF."
          action={<Button onClick={onLaunch}>Lançar</Button>}
        />
      ) : null}
      {monthCount > 0 && transactions.length === 0 ? (
        <p className="text-sm text-muted">Nenhum lançamento com este filtro.</p>
      ) : null}
      {transactions.length === 0 ? null : (
        <ul className="stagger flex flex-col divide-y divide-black/5 rounded-card bg-surface-raised shadow-soft">
          {transactions.map((transaction) => (
            <TransactionRow key={transaction.id} transaction={transaction} accounts={accounts} cards={cards} />
          ))}
        </ul>
      )}
    </section>
  );
}

function TransactionRow({
  transaction,
  accounts,
  cards,
}: {
  transaction: TransactionItem;
  accounts: AccountItem[];
  cards: CardItem[];
}) {
  const cents = decimalToCents(transaction.amount);
  const details = [
    formatDayMonth(transaction.purchase_date),
    sourceLabelOf(transaction, accounts, cards),
    categoryTextOf(transaction),
    typeLabelOf(transaction.type),
  ].filter((part): part is string => part !== null);
  return (
    <li className="flex items-center justify-between gap-3 p-4">
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="truncate text-sm font-medium">{transaction.description}</span>
        <span className="truncate text-xs text-muted">{details.join(" · ")}</span>
      </div>
      <span className={cn("shrink-0 text-sm font-medium tabular-nums", cents < 0 ? "text-danger" : "text-success")}>
        {formatMoney(cents)}
      </span>
    </li>
  );
}
