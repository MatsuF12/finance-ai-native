import { describe, expect, it } from "vitest";
import { budgetDatesOf, budgetMonthOf } from "@/domains/finance/utils/budget-period.util";

describe("FS-36: budget month of a purchase for a period starting on a given day", () => {
  it("day 1 is the calendar month", () => {
    expect(budgetMonthOf("2026-12-31", 1)).toBe("2026-12-01");
  });

  it("a period from day 5 starts on day 5, and the days before belong to the previous month", () => {
    expect(budgetMonthOf("2026-12-04", 5)).toBe("2026-11-01");
    expect(budgetMonthOf("2026-12-05", 5)).toBe("2026-12-01");
  });

  it("clamps a day-31 period to the last day of a short month", () => {
    expect(budgetMonthOf("2026-02-28", 31)).toBe("2026-02-01");
    expect(budgetMonthOf("2026-03-01", 31)).toBe("2026-02-01");
  });

  it("covers the purchases from the period start up to the next period start", () => {
    expect(budgetDatesOf("2026-12-01", 5)).toEqual({ from: "2026-12-05", until: "2027-01-05" });
  });
});
