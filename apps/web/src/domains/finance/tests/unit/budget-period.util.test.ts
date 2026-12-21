import { describe, expect, it } from "vitest";
import { addDays, budgetPeriodOf, daysBetween, localIsoDate } from "@/domains/finance/utils/budget-period.util";

describe("budgetPeriodOf", () => {
  it("starts on the start day and ends before the next one, when today is after it", () => {
    expect(budgetPeriodOf("2026-12-17", 5)).toEqual({ from: "2026-12-05", until: "2027-01-05" });
  });

  it("belongs to the previous cycle when today is before the start day", () => {
    expect(budgetPeriodOf("2026-12-03", 5)).toEqual({ from: "2026-11-05", until: "2026-12-05" });
  });

  it("counts the start day itself as the first day of the new period", () => {
    expect(budgetPeriodOf("2026-12-05", 5)).toEqual({ from: "2026-12-05", until: "2027-01-05" });
  });

  it("clamps a start day that the month does not have (31 becomes 28 in February)", () => {
    expect(budgetPeriodOf("2026-02-10", 31)).toEqual({ from: "2026-01-31", until: "2026-02-28" });
  });
});

describe("date helpers", () => {
  it("adds days across a year end", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });

  it("counts whole days between two dates", () => {
    expect(daysBetween("2026-12-17", "2027-01-05")).toBe(19);
    expect(daysBetween("2026-12-17", "2026-12-17")).toBe(0);
  });

  it("reads today as the local calendar day", () => {
    expect(localIsoDate(new Date(2026, 11, 17, 21, 10))).toBe("2026-12-17");
  });
});
