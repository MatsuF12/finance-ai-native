export function currentCompetenceMonth(now: Date = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, "0");
  return `${now.getFullYear()}-${month}-01`;
}

export function monthOf(isoDate: string): string {
  return `${isoDate.slice(0, 7)}-01`;
}

export function shiftCompetenceMonth(competenceMonth: string, offset: number): string {
  const [year = 0, month = 1] = competenceMonth.split("-").map(Number);
  const index = year * 12 + (month - 1) + offset;
  const targetYear = String(Math.floor(index / 12)).padStart(4, "0");
  const targetMonth = String((index % 12) + 1).padStart(2, "0");
  return `${targetYear}-${targetMonth}-01`;
}
