import { daysBetween } from "@/domains/finance/utils/date.util";
import { statementPeriodFor } from "@/domains/finance/utils/statement-cycle.util";

export interface CardPurchaseGroup {
  statementPeriod: string;
  closingDay: number;
  cardLinked: boolean;
  amountCents: number;
}

export function uncoveredPurchasesOf(groups: CardPurchaseGroup[], today: string): number {
  return sum(
    groups
      .filter((group) => !group.cardLinked || group.statementPeriod > statementPeriodFor(today, group.closingDay))
      .map((group) => group.amountCents),
  );
}

export function daysLeftOf(today: string, periodUntil: string): number {
  return daysBetween(today, periodUntil);
}

export function dailyAllowanceOf(input: { projectedCents: number; uncoveredCents: number; daysLeft: number }): number {
  return Math.floor((input.projectedCents + input.uncoveredCents) / input.daysLeft);
}

function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}
