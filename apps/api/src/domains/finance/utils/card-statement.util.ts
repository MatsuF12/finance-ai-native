import type { CardStatement, CycleRow, StatementStatus } from "@/domains/finance/types/card-statement.types";
import { statementClosingDateFor, statementDueDateFor } from "@/domains/finance/utils/statement-cycle.util";

export function buildCardStatement(row: CycleRow, closingDay: number, dueDay: number, today: string): CardStatement {
  const closingDate = statementClosingDateFor(row.periodStart, closingDay);
  const status = statementStatusOf(row, closingDate, today);
  const differenceCents = row.importedTotalCents === null ? null : row.importedTotalCents - row.purchasesCents;
  return {
    periodStart: row.periodStart,
    closingDate,
    dueDate: statementDueDateFor(closingDate, dueDay),
    status,
    type: row.importedTotalCents === null ? "calculated" : "imported",
    purchasesCents: row.purchasesCents,
    purchaseCount: row.purchaseCount,
    importedTotalCents: row.importedTotalCents,
    differenceCents,
    paidAt: row.paidAt,
    paidCents: row.paidCents,
    payable: status === "closed" && row.purchasesCents < 0,
  };
}

export function sortNewestFirst(statements: CardStatement[]): CardStatement[] {
  return [...statements].sort((left, right) => right.periodStart.localeCompare(left.periodStart));
}

function statementStatusOf(row: CycleRow, closingDate: string, today: string): StatementStatus {
  if (row.paidAt !== null) return "paid";
  return closingDate >= today ? "open" : "closed";
}
