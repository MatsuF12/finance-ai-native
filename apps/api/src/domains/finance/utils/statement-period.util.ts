import type { StatementPeriod } from "@/domains/finance/types/pdf-import.types";

export function statementPeriodOf(lines: readonly { purchaseDate: string }[]): StatementPeriod | null {
  const dates = lines.map((line) => line.purchaseDate).sort();
  const start = dates[0];
  const end = dates.at(-1);
  if (start === undefined || end === undefined) return null;
  return { start, end };
}
