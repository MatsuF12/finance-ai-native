export interface StatementCycle {
  start: string;
  end: string;
}

export function statementCycleOf(purchaseDate: string, closingDay: number): StatementCycle {
  const closingThisMonth = dayOfMonthIn(purchaseDate, 0, closingDay);
  const offset = purchaseDate <= closingThisMonth ? 0 : 1;
  const previousClosing = dayOfMonthIn(purchaseDate, offset - 1, closingDay);
  return {
    start: addDays(previousClosing, 1),
    end: dayOfMonthIn(purchaseDate, offset, closingDay),
  };
}

function dayOfMonthIn(isoDate: string, monthOffset: number, day: number): string {
  const [year = 0, month = 1] = isoDate.split("-").map(Number);
  const index = year * 12 + (month - 1) + monthOffset;
  const targetYear = Math.floor(index / 12);
  const targetMonth = (index % 12) + 1;
  const lastDay = new Date(Date.UTC(targetYear, targetMonth, 0)).getUTCDate();
  return toIsoDate(targetYear, targetMonth, Math.min(day, lastDay));
}

function addDays(isoDate: string, days: number): string {
  const [year = 0, month = 1, day = 1] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

function toIsoDate(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}
