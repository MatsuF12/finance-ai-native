import { categoryLabel } from "@/domains/finance/utils/category-label.util";
import { formatBrl, formatDayMonth } from "@/domains/finance/utils/format.util";

type ReviewCategory = Parameters<typeof categoryLabel>[0];

export interface ReviewLine {
  id: string;
  purchaseDate: string;
  description: string;
  amount: string;
  // Flagged lines come from the audit (the lines do not add up to the statement total) and block completion until reviewed.
  flagged: boolean;
  reviewed: boolean;
  suggestedCategory: ReviewCategory | null;
  category: ReviewCategory | null;
  // The other account the line names. It is a suggestion until the user confirms it (decision 2026-12-14 15:05).
  counterpartName: string | null;
  counterpartStatus: "suggested" | "confirmed" | "none";
}

interface ImportReviewTableProps {
  lines: ReviewLine[];
  onCategoryChange: (lineId: string, category: ReviewCategory) => void;
  onReview: (lineId: string) => void;
  onConfirmCounterpart: (lineId: string) => void;
  onSave: () => void;
}

const CATEGORIES: ReviewCategory[] = ["food", "transport", "housing"];

// Parent owns the state. This table only shows lines and reports edits, so saving makes no inference call (FS-27).
export function ImportReviewTable({
  lines,
  onCategoryChange,
  onReview,
  onConfirmCounterpart,
  onSave,
}: ImportReviewTableProps) {
  return (
    <section aria-labelledby="import-review-title">
      <h2 id="import-review-title">Revisar lançamentos</h2>
      <table>
        <thead>
          <tr>
            <th scope="col">Data</th>
            <th scope="col">Descrição</th>
            <th scope="col">Valor</th>
            <th scope="col">Categoria</th>
            <th scope="col">Auditoria</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((line) => (
            <tr key={line.id}>
              <td>{formatDayMonth(line.purchaseDate)}</td>
              <td>
                {line.description}
                {counterpartAction(line, onConfirmCounterpart)}
              </td>
              <td>{formatBrl(line.amount)}</td>
              <td>
                <select
                  aria-label={`Categoria de ${line.description}`}
                  value={line.category ?? line.suggestedCategory ?? ""}
                  onChange={(event) => onCategoryChange(line.id, event.target.value as ReviewCategory)}
                >
                  {CATEGORIES.map((category) => (
                    <option key={category} value={category}>
                      {categoryLabel(category)}
                    </option>
                  ))}
                </select>
                {line.suggestedCategory === null ? null : (
                  <small>Sugestão: {categoryLabel(line.suggestedCategory)}</small>
                )}
              </td>
              <td>
                <AuditCell line={line} onReview={onReview} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <button type="button" onClick={onSave}>
        Salvar lançamentos
      </button>
    </section>
  );
}

function counterpartAction(line: ReviewLine, onConfirm: (lineId: string) => void) {
  const name = line.counterpartName ?? "outra conta";
  if (line.counterpartStatus === "confirmed") return <small>Transferência para {name}</small>;
  if (line.counterpartStatus === "none") return null;
  return (
    <button
      type="button"
      aria-label={`Confirmar transferência para ${name}: ${line.description}`}
      onClick={() => onConfirm(line.id)}
    >
      Confirmar transferência para {name}
    </button>
  );
}

function AuditCell({ line, onReview }: { line: ReviewLine; onReview: (lineId: string) => void }) {
  if (!line.flagged) return null;
  if (line.reviewed) return <small>Sinalizada, revisada</small>;
  return (
    <button type="button" aria-label={`Marcar como revisada: ${line.description}`} onClick={() => onReview(line.id)}>
      Marcar como revisada
    </button>
  );
}
