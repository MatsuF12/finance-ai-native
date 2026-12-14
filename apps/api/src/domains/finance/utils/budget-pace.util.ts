export interface PaceInput {
  limitCents: number;
  spentToDateCents: number;
  elapsedDays: number;
  totalDays: number;
}

export interface Pace extends PaceInput {
  projectedCents: number;
  warning: boolean;
}

// Yellow pace warning (decision 2026-12-11 00:52): at least 80% consumed AND the projected month-end spend is above the limit.
// Integer arithmetic only. The projection rounds down to the cent.
export function paceOf(input: PaceInput): Pace {
  const projectedCents = Math.floor((input.spentToDateCents * input.totalDays) / input.elapsedDays);
  const warning =
    input.limitCents > 0 &&
    input.spentToDateCents * 100 >= input.limitCents * PACE_THRESHOLD_PERCENT &&
    projectedCents > input.limitCents;
  return { ...input, projectedCents, warning };
}

const PACE_THRESHOLD_PERCENT = 80;
