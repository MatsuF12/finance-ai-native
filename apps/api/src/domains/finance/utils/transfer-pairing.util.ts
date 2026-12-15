import type { OpenLeg } from "@/domains/finance/types/transfer.types";
import { daysBetween } from "@/domains/finance/utils/date.util";

export interface PairPlan {
  outflowTransferId: string;
  inflowTransferId: string;
}

// Greedy by date: each outflow takes the first free inflow that matches (FS-44).
export function planPairs(legs: OpenLeg[]): PairPlan[] {
  const outflows = legs.filter((leg) => leg.side === "outflow");
  const inflows = legs.filter((leg) => leg.side === "inflow");
  const taken = new Set<string>();
  const plans: PairPlan[] = [];

  for (const outflow of outflows) {
    const inflow = inflows.find((candidate) => !taken.has(candidate.transferId) && isPair(outflow, candidate));
    if (inflow === undefined) continue;
    taken.add(inflow.transferId);
    plans.push({ outflowTransferId: outflow.transferId, inflowTransferId: inflow.transferId });
  }
  return plans;
}

// Amounts differ by at most one cent and dates by at most two calendar days, both limits inclusive (FS-44).
function isPair(outflow: OpenLeg, inflow: OpenLeg): boolean {
  if (outflow.accountId === inflow.accountId) return false;
  if (outflow.amountCents >= 0 || inflow.amountCents <= 0) return false;
  const amountGapCents = Math.abs(outflow.amountCents + inflow.amountCents);
  const dayGap = Math.abs(daysBetween(outflow.purchaseDate, inflow.purchaseDate));
  return amountGapCents <= AMOUNT_TOLERANCE_CENTS && dayGap <= DATE_TOLERANCE_DAYS;
}

const AMOUNT_TOLERANCE_CENTS = 1;
const DATE_TOLERANCE_DAYS = 2;
