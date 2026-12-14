interface CalendarDate {
  year: number;
  month: number;
  day: number;
}

// Input is an ISO date already validated at the HTTP boundary.
export function parseIsoDate(isoDate: string): CalendarDate {
  const [, year = "", month = "", day = ""] = ISO_DATE.exec(isoDate) ?? [];
  return { year: Number(year), month: Number(month), day: Number(day) };
}

// The day of a month shifted by `monthOffset`, clamped to that month's last day (30 Feb becomes 28 Feb).
export function dayOfMonthIn(isoDate: string, monthOffset: number, day: number): string {
  const { year, month } = parseIsoDate(isoDate);
  const index = year * 12 + (month - 1) + monthOffset;
  const targetYear = Math.floor(index / 12);
  const targetMonth = (index % 12) + 1;
  return toIsoDate(targetYear, targetMonth, Math.min(day, daysInMonth(targetYear, targetMonth)));
}

export function addMonths(isoDate: string, monthOffset: number): string {
  return dayOfMonthIn(isoDate, monthOffset, parseIsoDate(isoDate).day);
}

export function addDays(isoDate: string, days: number): string {
  const { year, month, day } = parseIsoDate(isoDate);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

export function firstOfMonth(isoDate: string): string {
  return dayOfMonthIn(isoDate, 0, 1);
}

// Whole days from `from` to `to`, so `to` equal to `from` gives 0.
export function daysBetween(from: string, to: string): number {
  return (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS;
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function toIsoDate(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_MS = 86_400_000;
