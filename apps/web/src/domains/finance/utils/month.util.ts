// First day of the current month, the competence month the dashboard opens on.
export function currentCompetenceMonth(now: Date = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, "0");
  return `${now.getFullYear()}-${month}-01`;
}
