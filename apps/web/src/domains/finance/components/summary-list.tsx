import { formatBrl, formatDayMonth } from "@/domains/finance/utils/format.util";
import type { SummaryItem } from "@/domains/finance/types/finance-api.types";

interface SummaryListProps {
  items: SummaryItem[];
}

export function SummaryList({ items }: SummaryListProps) {
  return (
    <section aria-labelledby="summary-title">
      <h3 id="summary-title">Resumos</h3>
      {items.length === 0 ? <p>Nenhum resumo ainda.</p> : null}
      <ul>
        {items.map((item) => (
          <li key={item.id}>
            <span>{formatDayMonth(item.summary_date)}</span>{" "}
            <span>Quanto posso gastar {formatBrl(item.spend_left)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
