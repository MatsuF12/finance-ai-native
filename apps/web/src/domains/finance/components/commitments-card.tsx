import { formatBrl, formatDayMonth } from "@/domains/finance/utils/format.util";
import { installmentStatusLabel } from "@/domains/finance/utils/installment-status.util";
import type { CommitmentItem } from "@/domains/finance/types/finance-api.types";

interface CommitmentsCardProps {
  items: CommitmentItem[];
  total: string;
  onOpenAll: () => void;
}

export function CommitmentsCard({ items, total, onOpenAll }: CommitmentsCardProps) {
  return (
    <section aria-labelledby="commitments-card-title">
      <h2 id="commitments-card-title">Compromissos do mês</h2>
      <p>Total: {formatBrl(total)}</p>
      <CommitmentList items={items} emptyText="Nenhum compromisso neste mês." />
      <button type="button" onClick={onOpenAll}>
        Ver todos
      </button>
    </section>
  );
}

interface CommitmentListProps {
  items: CommitmentItem[];
  emptyText: string;
}

export function CommitmentList({ items, emptyText }: CommitmentListProps) {
  if (items.length === 0) return <p>{emptyText}</p>;
  return (
    <ul>
      {items.map((item) => (
        <li key={item.id}>
          <span>{formatDayMonth(item.planned_date)}</span> <span>{item.description}</span>{" "}
          <span>
            {item.number}/{item.count}
          </span>{" "}
          <span>{formatBrl(item.amount)}</span> <span>{installmentStatusLabel(item.status)}</span>
        </li>
      ))}
    </ul>
  );
}
