import type { ReactNode } from "react";
import { formatBrl, formatDayMonth } from "@/domains/finance/utils/format.util";
import { installmentStatusLabel } from "@/domains/finance/utils/installment-status.util";
import type { CommitmentItem } from "@/domains/finance/types/finance-api.types";

interface CommitmentListProps {
  items: CommitmentItem[];
  emptyText: string;
  renderAction?: (item: CommitmentItem) => ReactNode;
}

export function CommitmentList({ items, emptyText, renderAction }: CommitmentListProps) {
  if (items.length === 0) return <p>{emptyText}</p>;
  return (
    <ul>
      {items.map((item) => (
        <li key={item.id}>
          <span>{formatDayMonth(item.planned_date)}</span> <span>{item.description}</span>{" "}
          <span>
            {item.number}/{item.count}
          </span>{" "}
          <span>{formatBrl(item.amount)}</span> <span>{installmentStatusLabel(item.status)}</span>{" "}
          {renderAction?.(item)}
        </li>
      ))}
    </ul>
  );
}
