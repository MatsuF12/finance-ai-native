import { CategoryOptions } from "@/domains/finance/components/category-options";
import type { ReviewLine } from "@/domains/finance/components/import-review-table";
import { decimalToCents, formatDayMonth } from "@/domains/finance/utils/format.util";
import { categoryLabel, type CategoryName } from "@/domains/finance/utils/category-label.util";
import { Button } from "@/shared/ui/button";
import { Chip } from "@/shared/ui/chip";
import { cn } from "@/shared/utils/cn.util";
import { formatMoney } from "@/shared/utils/format.util";

interface ImportReviewLineProps {
  line: ReviewLine;
  onCategoryChange: (category: CategoryName) => void;
  onReview: () => void;
  onAcceptCounterpart: () => void;
  onRejectCounterpart: () => void;
}

export function ImportReviewLine({
  line,
  onCategoryChange,
  onReview,
  onAcceptCounterpart,
  onRejectCounterpart,
}: ImportReviewLineProps) {
  const cents = decimalToCents(line.amount);
  const needsReview = line.flagged && !line.reviewed;
  return (
    <li
      className={cn(
        "flex flex-col gap-3 rounded-card bg-surface-raised p-4 shadow-soft",
        LINE_GRID,
        needsReview && "border-l-4 border-warning",
      )}
    >
      <span className="text-sm tabular-nums">{formatDayMonth(line.purchaseDate)}</span>
      <span className="truncate text-sm font-medium">{line.description}</span>
      <span className={cn("text-sm font-medium tabular-nums", cents < 0 ? "text-danger" : "text-success")}>
        {formatMoney(cents)}
      </span>
      <div className="flex flex-col gap-1">
        <select
          aria-label={`Categoria de ${line.description}`}
          value={line.category ?? ""}
          onChange={(event) => onCategoryChange(event.target.value as CategoryName)}
          className="rounded-2xl bg-white px-3 py-2 text-sm shadow-soft"
        >
          {line.category === null ? <option value="">Sem categoria</option> : null}
          <CategoryOptions />
        </select>
        {line.category === null && line.suggestedCategory !== null ? (
          <span className="text-xs text-muted">Sugerida: {categoryLabel(line.suggestedCategory)}</span>
        ) : null}
      </div>
      <Situation line={line} />
      <Actions
        line={line}
        onReview={onReview}
        onAcceptCounterpart={onAcceptCounterpart}
        onRejectCounterpart={onRejectCounterpart}
      />
    </li>
  );
}

function Situation({ line }: { line: ReviewLine }) {
  const audit = auditLabelOf(line);
  return (
    <div className="flex flex-col items-start gap-1">
      <Chip label={audit.label} tone={audit.tone} />
      {line.counterpartStatus === "none" ? null : <span className="text-xs text-muted">{counterpartTextOf(line)}</span>}
    </div>
  );
}

function Actions({
  line,
  onReview,
  onAcceptCounterpart,
  onRejectCounterpart,
}: Pick<ImportReviewLineProps, "line" | "onReview" | "onAcceptCounterpart" | "onRejectCounterpart">) {
  const name = line.counterpartName ?? "outra conta";
  const showReview = line.flagged && !line.reviewed;
  const showCounterpart = line.counterpartStatus === "suggested";
  if (!showReview && !showCounterpart) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {showReview ? (
        <Button
          variant="secondary"
          aria-label={`Marcar como revisada: ${line.description}`}
          onClick={onReview}
          className="px-4 py-2 text-xs"
        >
          Marcar como revisada
        </Button>
      ) : null}
      {showCounterpart ? (
        <>
          <Button
            aria-label={`Confirmar transferência para ${name}: ${line.description}`}
            onClick={onAcceptCounterpart}
            className="px-4 py-2 text-xs"
          >
            Confirmar transferência
          </Button>
          <Button
            variant="secondary"
            aria-label={`Não é transferência: ${line.description}`}
            onClick={onRejectCounterpart}
            className="px-4 py-2 text-xs"
          >
            Não é transferência
          </Button>
        </>
      ) : null}
    </div>
  );
}

function auditLabelOf(line: ReviewLine): { label: string; tone: "neutral" | "warning" | "success" } {
  if (!line.flagged) return { label: "Sem alerta", tone: "neutral" };
  if (line.reviewed) return { label: "Revisada", tone: "success" };
  return { label: "Conferir", tone: "warning" };
}

export const LINE_GRID = "md:grid md:grid-cols-[64px_minmax(0,1fr)_120px_160px_240px_200px] md:items-center md:gap-3";

function counterpartTextOf(line: ReviewLine): string {
  const name = line.counterpartName ?? "outra conta";
  switch (line.counterpartStatus) {
    case "suggested":
      return `Possível transferência para ${name}`;
    case "confirmed":
      return `Transferência para ${name}`;
    case "rejected":
      return "Lançamento comum, não é transferência";
    case "none":
      return "";
  }
}
