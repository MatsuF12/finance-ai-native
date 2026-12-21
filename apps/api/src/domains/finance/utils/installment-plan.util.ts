import type {
  CardInstallmentRow,
  CommitmentsHorizon,
  InstallmentPlanGroup,
} from "@/domains/finance/types/installment.types";
import { budgetDatesOf } from "@/domains/finance/utils/budget-period.util";
import { addMonths } from "@/domains/finance/utils/date.util";

export function groupInstallmentPlans(rows: CardInstallmentRow[]): InstallmentPlanGroup[] {
  const groups = new Map<string, CardInstallmentRow[]>();
  for (const row of rows) {
    groups.set(row.planId, [...(groups.get(row.planId) ?? []), row]);
  }
  return [...groups.values()].map(toPlanGroup);
}

function toPlanGroup(installments: CardInstallmentRow[]): InstallmentPlanGroup {
  const [first] = installments;
  if (first === undefined) throw new Error("a plan group has at least one installment");
  const open = installments.filter((installment) => installment.status !== "paid");
  return {
    planId: first.planId,
    description: first.description,
    count: first.count,
    totalCents: first.totalCents,
    paidCount: installments.length - open.length,
    remainingCents: open.reduce((total, installment) => total + installment.amountCents, 0),
    nextDueDate: open.map((installment) => installment.plannedDate).sort()[0] ?? null,
    installments,
  };
}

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

export function commitmentWindow(
  competenceMonth: string,
  horizon: CommitmentsHorizon,
  startDay: number,
): CommitmentWindow {
  const period = budgetDatesOf(competenceMonth, startDay);
  if (horizon === "all") return { from: period.from, until: null };
  if (horizon === "month") return { from: period.from, until: period.until };
  return { from: period.from, until: budgetDatesOf(addMonths(competenceMonth, 3), startDay).from };
}

export function splitInstallmentCents(totalCents: number, count: number): number[] {
  const baseCents = Math.trunc(totalCents / count);
  const remainderCents = totalCents - baseCents * count;
  return Array.from({ length: count }, (_, index) => (index === count - 1 ? baseCents + remainderCents : baseCents));
}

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
