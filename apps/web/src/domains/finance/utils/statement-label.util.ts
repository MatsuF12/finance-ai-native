import { formatDayMonth } from "@/domains/finance/utils/format.util";
import type { CardStatement } from "@/domains/finance/types/finance-api.types";

export type StatementStatus = CardStatement["status"];
export type StatementType = CardStatement["type"];

export function statementStatusLabel(status: StatementStatus): string {
  switch (status) {
    case "open":
      return "Aberta";
    case "closed":
      return "Fechada";
    case "paid":
      return "Paga";
  }
}

export function statementTypeLabel(type: StatementType): string {
  return type === "imported" ? "Importada" : "Calculada";
}

export function cycleRangeLabel(periodStart: string, closingDate: string): string {
  return `${formatDayMonth(periodStart)} a ${formatDayMonth(closingDate)}`;
}
