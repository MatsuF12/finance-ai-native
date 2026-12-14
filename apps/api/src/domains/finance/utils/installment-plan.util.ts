import type { CommitmentsHorizon } from "@/domains/finance/types/installment.types";
import { addMonths } from "@/domains/finance/utils/date.util";

export interface PlannedInstallment {
  id: string;
  number: number;
  count: number;
  status: "planned" | "paid" | "orphan";
}

export type InstallmentMatch = { kind: "confirm-planned"; installmentId: string } | { kind: "orphan" };

export interface CommitmentWindow {
  from: string;
  until: string | null;
}

// Commitments of a financial month: the month itself, the next 3 months, or everything from the month on.
export function commitmentWindow(competenceMonth: string, horizon: CommitmentsHorizon): CommitmentWindow {
  if (horizon === "all") return { from: competenceMonth, until: null };
  return { from: competenceMonth, until: addMonths(competenceMonth, horizon === "3m" ? 3 : 1) };
}

// Splits a total in cents into equal parts; the last part takes the rounding remainder, so the parts add up exactly.
export function splitInstallmentCents(totalCents: number, count: number): number[] {
  const baseCents = Math.trunc(totalCents / count);
  const remainderCents = totalCents - baseCents * count;
  return Array.from({ length: count }, (_, index) => (index === count - 1 ? baseCents + remainderCents : baseCents));
}

// A PDF line that names a planned installment confirms that row. The caller then writes no new transaction.
export function matchInstallmentLine(description: string, planned: readonly PlannedInstallment[]): InstallmentMatch {
  const reference = parseInstallmentReference(description);
  if (reference === null) return { kind: "orphan" };

  const row = planned.find(
    (item) => item.status === "planned" && item.number === reference.number && item.count === reference.count,
  );
  if (row === undefined) return { kind: "orphan" };
  return { kind: "confirm-planned", installmentId: row.id };
}

function parseInstallmentReference(description: string): { number: number; count: number } | null {
  const match = INSTALLMENT_REFERENCE.exec(description);
  if (match === null) return null;
  return { number: Number(match[1]), count: Number(match[2]) };
}

const INSTALLMENT_REFERENCE = /parcela\s+(\d+)\s+de\s+(\d+)/i;
