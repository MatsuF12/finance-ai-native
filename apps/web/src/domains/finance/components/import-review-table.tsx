import { ImportReviewLine, LINE_GRID } from "@/domains/finance/components/import-review-line";
import type { CategoryName } from "@/domains/finance/utils/category-label.util";
import { Button } from "@/shared/ui/button";
import { cn } from "@/shared/utils/cn.util";

export type CounterpartStatus = "suggested" | "confirmed" | "rejected" | "none";

export interface ReviewLine {
  id: string;
  purchaseDate: string;
  description: string;
  amount: string;
  flagged: boolean;
  reviewed: boolean;
  suggestedCategory: CategoryName | null;
  category: CategoryName | null;
  counterpartName: string | null;
  counterpartStatus: CounterpartStatus;
}

interface ImportReviewTableProps {
  lines: ReviewLine[];
  pendingCount: number;
  concluding: boolean;
  onCategoryChange: (lineId: string, category: CategoryName) => void;
  onReview: (lineId: string) => void;
  onAcceptCounterpart: (lineId: string) => void;
  onRejectCounterpart: (lineId: string) => void;
  onConclude: () => void;
}

export function ImportReviewTable({
  lines,
  pendingCount,
  concluding,
  onCategoryChange,
  onReview,
  onAcceptCounterpart,
  onRejectCounterpart,
  onConclude,
}: ImportReviewTableProps) {
  return (
    <section aria-labelledby="import-review-title" className="flex flex-col gap-4">
      <h2 id="import-review-title" className="text-lg font-semibold">
        Lançamentos extraídos
      </h2>
      <ul aria-label="Lançamentos extraídos" className="flex flex-col gap-3">
        <li aria-hidden="true" className={cn("hidden gap-3 px-4 text-xs font-medium text-muted", LINE_GRID)}>
          <span>Data</span>
          <span>Descrição / Estabelecimento</span>
          <span>Valor</span>
          <span>Categoria sugerida</span>
          <span>Status</span>
          <span>Ações</span>
        </li>
        {lines.map((line) => (
          <ImportReviewLine
            key={line.id}
            line={line}
            onCategoryChange={(category) => onCategoryChange(line.id, category)}
            onReview={() => onReview(line.id)}
            onAcceptCounterpart={() => onAcceptCounterpart(line.id)}
            onRejectCounterpart={() => onRejectCounterpart(line.id)}
          />
        ))}
      </ul>
      <ConcludeBar pendingCount={pendingCount} concluding={concluding} onConclude={onConclude} />
    </section>
  );
}

function ConcludeBar({
  pendingCount,
  concluding,
  onConclude,
}: {
  pendingCount: number;
  concluding: boolean;
  onConclude: () => void;
}) {
  const blocked = pendingCount > 0;
  return (
    <div
      className={cn(
        "flex flex-col gap-3 rounded-tile bg-surface-raised p-4 shadow-soft",
        "md:flex-row md:items-center md:justify-between",
      )}
    >
      <p className="text-sm text-muted">
        {blocked
          ? `Revise ${pendingCount} ${pendingCount === 1 ? "linha marcada" : "linhas marcadas"} para concluir.`
          : "Nenhuma linha pendente de conferência."}
      </p>
      <Button type="button" disabled={blocked || concluding} onClick={onConclude} className="self-start md:self-auto">
        {concluding ? "Concluindo…" : "Concluir importação"}
      </Button>
    </div>
  );
}
