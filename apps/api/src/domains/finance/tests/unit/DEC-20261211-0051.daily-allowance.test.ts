import { describe, expect, it } from "vitest";
import {
  dailyAllowanceOf,
  daysLeftOf,
  uncoveredPurchasesOf,
  type CardPurchaseGroup,
} from "@/domains/finance/utils/daily-allowance.util";

describe("DEC-20261211-0051: daily figure rules", () => {
  it("counts today in the days left, and the period end is exclusive", () => {
    expect(daysLeftOf("2026-12-31", "2027-01-01")).toBe(1);
    expect(daysLeftOf("2026-12-05", "2027-01-01")).toBe(27);
  });

  it("rounds down to the cent, also for a negative figure", () => {
    expect(dailyAllowanceOf({ projectedCents: 90000, uncoveredCents: 0, daysLeft: 27 })).toBe(3333);
    expect(dailyAllowanceOf({ projectedCents: -100, uncoveredCents: 0, daysLeft: 3 })).toBe(-34);
  });

  it("subtracts uncovered purchases from the projected balance", () => {
    expect(dailyAllowanceOf({ projectedCents: 90000, uncoveredCents: -5000, daysLeft: 27 })).toBe(3148);
  });

  it("leaves out the cycles a linked card holds up to today, and counts a later cycle and an unlinked card", () => {
    const groups: CardPurchaseGroup[] = [
      { statementPeriod: "2026-11-04", closingDay: 3, cardLinked: true, amountCents: -4000 },
      { statementPeriod: "2026-12-04", closingDay: 3, cardLinked: true, amountCents: -700 },
      { statementPeriod: "2027-01-04", closingDay: 3, cardLinked: true, amountCents: -900 },
      { statementPeriod: "2026-11-04", closingDay: 3, cardLinked: false, amountCents: -5000 },
    ];

    expect(uncoveredPurchasesOf(groups, "2026-12-05")).toBe(-5900);
  });
});
