import { addMonths } from "@/domains/finance/utils/date.util";

export interface CategoryLedgerInput {
  limitCents: number;
  windowMonths: number;
  startMonth: string;
  // Positive spend per competence month, in cents.
  spentByMonth: ReadonlyMap<string, number>;
}

// A surplus that left its window in `expiredIn`. Whatever is left of it moves to the reserve (FS-04).
export interface SurplusExpiry {
  period: string;
  cents: number;
  expiredIn: string;
}

export interface CategoryLedger {
  // Carryover usable at the start of each month, before that month's spending.
  carryByMonth: Map<string, number>;
  expiries: SurplusExpiry[];
}

// Walks the months from the category start to `lastMonth`. Each month's surplus is usable for the next `windowMonths`
// months. Overspend draws on the oldest surplus first (FIFO). Pure: the same input always gives the same ledger.
export function simulateLedger(input: CategoryLedgerInput, lastMonth: string): CategoryLedger {
  const pool: Surplus[] = [];
  const carryByMonth = new Map<string, number>();
  const expiries: SurplusExpiry[] = [];

  for (const month of monthsFrom(input.startMonth, lastMonth)) {
    expiries.push(...expireBefore(pool, month, input.windowMonths));
    const carryCents = sum(pool.map((surplus) => surplus.cents));
    const spentCents = input.spentByMonth.get(month) ?? 0;
    const overspendCents = Math.max(0, spentCents - input.limitCents);
    draw(pool, Math.min(carryCents, overspendCents));
    carryByMonth.set(month, carryCents);

    const surplusCents = Math.max(0, input.limitCents - spentCents);
    if (surplusCents > 0) pool.push({ period: month, cents: surplusCents });
  }
  return { carryByMonth, expiries };
}

interface Surplus {
  period: string;
  cents: number;
}

function monthsFrom(startMonth: string, lastMonth: string): string[] {
  const months: string[] = [];
  for (let offset = 0; addMonths(startMonth, offset) <= lastMonth; offset++) {
    months.push(addMonths(startMonth, offset));
  }
  return months;
}

// A surplus from month m is usable in m+1 .. m+window. It leaves the pool when a month past that range starts.
function expireBefore(pool: Surplus[], month: string, windowMonths: number): SurplusExpiry[] {
  const expired: SurplusExpiry[] = [];
  for (let index = pool.length - 1; index >= 0; index--) {
    const surplus = pool[index];
    if (surplus === undefined || addMonths(surplus.period, windowMonths) >= month) continue;
    pool.splice(index, 1);
    expired.push({ period: surplus.period, cents: surplus.cents, expiredIn: month });
  }
  return expired.reverse();
}

// Consumes the oldest surplus first.
function draw(pool: Surplus[], amountCents: number): void {
  let remaining = amountCents;
  for (const surplus of pool) {
    if (remaining === 0) break;
    const taken = Math.min(surplus.cents, remaining);
    surplus.cents -= taken;
    remaining -= taken;
  }
  for (let index = pool.length - 1; index >= 0; index--) {
    if (pool[index]?.cents === 0) pool.splice(index, 1);
  }
}

function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

// Spend above the limit plus carryover, in cents. Never negative.
export function overspendOf(input: { spentCents: number; limitCents: number; carryCents: number }): number {
  return Math.max(0, input.spentCents - (input.limitCents + input.carryCents));
}
