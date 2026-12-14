export type ReserveMode = "automatic" | "confirmation";

export type OverrunOrigin = "none" | "reserve" | "reserve_awaiting_confirmation" | "main_balance";

export interface Overrun {
  amountCents: number;
  origin: OverrunOrigin;
  // A main-balance overrun always raises a visible alert (FS-37: never silent).
  alert: boolean;
}

// The reserve covers what it can. The rest of the overrun comes from the main balance (FS-37).
// In confirmation mode nothing is debited yet, so the caller passes what the reserve could cover.
export function classifyOverrun(input: {
  amountCents: number;
  reserveCoverCents: number;
  reserveMode: ReserveMode;
}): Overrun {
  if (input.amountCents === 0) return { amountCents: 0, origin: "none", alert: false };
  if (input.amountCents > input.reserveCoverCents) {
    return { amountCents: input.amountCents, origin: "main_balance", alert: true };
  }
  return { amountCents: input.amountCents, origin: reserveOrigin(input.reserveMode), alert: false };
}

function reserveOrigin(mode: ReserveMode): OverrunOrigin {
  return mode === "automatic" ? "reserve" : "reserve_awaiting_confirmation";
}

// One overspend's share of the reserve (FS-37). `alreadyCoveredCents` is what an earlier close took for this period,
// so a repeated close moves only the difference. A smaller overspend gives the difference back.
export function reserveCoverOf(input: { reserveCents: number; alreadyCoveredCents: number; overspendCents: number }): {
  coveredCents: number;
  deltaCents: number;
} {
  const coveredCents = Math.min(input.reserveCents + input.alreadyCoveredCents, input.overspendCents);
  return { coveredCents, deltaCents: coveredCents - input.alreadyCoveredCents };
}
