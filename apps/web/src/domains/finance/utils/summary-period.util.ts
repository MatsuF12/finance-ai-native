import { addDays } from "@/domains/finance/utils/budget-period.util";
import type { SummaryItem } from "@/domains/finance/types/finance-api.types";

export type SummaryPeriod = "daily" | "weekly" | "monthly";

export function groupSummaries(items: SummaryItem[], period: SummaryPeriod): SummaryItem[] {
  const newestFirst = [...items].sort((a, b) => b.summary_date.localeCompare(a.summary_date));
  if (period === "daily") return newestFirst;
  const keyOf = period === "weekly" ? weekKeyOf : monthKeyOf;
  const seen = new Set<string>();
  return newestFirst.filter((item) => {
    const key = keyOf(item);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function weekKeyOf(item: SummaryItem): string {
  const weekday = new Date(`${item.summary_date}T00:00:00Z`).getUTCDay();
  return addDays(item.summary_date, -((weekday + 6) % 7));
}

function monthKeyOf(item: SummaryItem): string {
  return item.competence_month;
}
