export interface BudgetPeriod {
  from: string;
  until: string;
}

export function localIsoDate(now: Date): string {
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

export function budgetPeriodOf(today: string, startDay: number): BudgetPeriod {
  const [year = 0, month = 1] = today.split("-").map(Number);
  const thisStart = dayIn(year, month, startDay);
  if (today >= thisStart) return { from: thisStart, until: dayIn(year, month + 1, startDay) };
  return { from: dayIn(year, month - 1, startDay), until: thisStart };
}

export function addDays(isoDate: string, days: number): string {
  return new Date(Date.parse(`${isoDate}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
  return (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS;
}

function dayIn(year: number, month: number, day: number): string {
  const monthStart = new Date(Date.UTC(year, month - 1, 1));
  const normalizedYear = monthStart.getUTCFullYear();
  const normalizedMonth = monthStart.getUTCMonth();
  const lastDay = new Date(Date.UTC(normalizedYear, normalizedMonth + 1, 0)).getUTCDate();
  return new Date(Date.UTC(normalizedYear, normalizedMonth, Math.min(day, lastDay))).toISOString().slice(0, 10);
}

const DAY_MS = 86_400_000;
