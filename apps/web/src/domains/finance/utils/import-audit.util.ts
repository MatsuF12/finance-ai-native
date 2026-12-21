import type { ImportLine } from "@/domains/finance/types/finance-api.types";
import { decimalToCents } from "@/domains/finance/utils/format.util";

export interface ImportAudit {
  sumCents: number;
  totalCents: number | null;
  flaggedCount: number;
}

export function auditOf(lines: ImportLine[], statementTotal: string | null): ImportAudit {
  return {
    sumCents: lines.reduce((total, line) => total + decimalToCents(line.amount), 0),
    totalCents: statementTotal === null ? null : decimalToCents(statementTotal),
    flaggedCount: lines.filter((line) => line.flagged).length,
  };
}
