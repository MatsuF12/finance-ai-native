import { CommitmentsCard } from "@/domains/finance/components/commitments-card";
import { categoryLabel } from "@/domains/finance/utils/category-label.util";
import { formatBrl } from "@/domains/finance/utils/format.util";
import { overrunLabel } from "@/domains/finance/utils/overrun-label.util";
import type { DashboardBody } from "@/domains/finance/types/finance-api.types";

interface DashboardContentProps {
  dashboard: DashboardBody;
  onOpenCommitments: () => void;
}

export function DashboardContent({ dashboard, onOpenCommitments }: DashboardContentProps) {
  return (
    <>
      <section aria-labelledby="spend-left-title">
        <h2 id="spend-left-title">Quanto posso gastar</h2>
        <p>{formatBrl(dashboard.spend_left)}</p>
        <p>
          Movimentos do mês: {formatBrl(dashboard.month_total)}. Sobras: {formatBrl(dashboard.carryover)}. Compromissos:{" "}
          {formatBrl(dashboard.commitments_total)}.
        </p>
      </section>

      <section aria-labelledby="budget-title">
        <h2 id="budget-title">Orçamento por categoria</h2>
        {dashboard.categories.length === 0 ? <p>Nenhum orçamento definido.</p> : null}
        <ul>
          {dashboard.categories.map((position) => (
            <li key={position.category}>
              <span>{categoryLabel(position.category)}</span> <span>Limite {formatBrl(position.limit)}</span>{" "}
              <span>Gasto {formatBrl(position.spent)}</span> <span>Resta {formatBrl(position.remaining)}</span>
              {overrunLabel(position.overrun.origin) === null ? null : (
                <p role={position.overrun.alert ? "alert" : undefined}>{overrunLabel(position.overrun.origin)}</p>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="transactions-title">
        <h2 id="transactions-title">Lançamentos do mês</h2>
        {dashboard.transactions.length === 0 ? <p>Nenhum lançamento neste mês.</p> : null}
        <ul>
          {dashboard.transactions.map((transaction) => (
            <li key={transaction.id}>
              <span>{transaction.description}</span> <span>{formatBrl(transaction.amount)}</span>
            </li>
          ))}
        </ul>
      </section>

      <CommitmentsCard
        items={dashboard.commitments}
        total={dashboard.commitments_total}
        onOpenAll={onOpenCommitments}
      />
    </>
  );
}
