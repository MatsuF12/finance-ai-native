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

export function paceOf(input: PaceInput): Pace {
  const projectedCents = Math.floor((input.spentToDateCents * input.totalDays) / input.elapsedDays);
  const warning =
    input.limitCents > 0 &&
    input.spentToDateCents * 100 >= input.limitCents * PACE_THRESHOLD_PERCENT &&
    projectedCents > input.limitCents;
  return { ...input, projectedCents, warning };
}

const PACE_THRESHOLD_PERCENT = 80;
