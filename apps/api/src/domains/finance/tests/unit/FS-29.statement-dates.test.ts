import { describe, expect, it } from "vitest";
import {
  statementClosingDateFor,
  statementDueDateFor,
  statementPeriodFor,
} from "@/domains/finance/utils/statement-cycle.util";
import { buildCardStatement } from "@/domains/finance/utils/card-statement.util";

describe("FS-29: closing and due dates of a statement cycle", () => {
  it("the closing date is the first closing day on or after the cycle start", () => {
    expect(statementClosingDateFor("2026-11-04", 3)).toBe("2026-12-03");
    expect(statementClosingDateFor("2026-03-01", 31)).toBe("2026-03-31");
  });

  it("round-trips with the purchase rule: every purchase of a cycle maps back to that cycle", () => {
    const start = statementPeriodFor("2026-11-20", 3);

    expect(start).toBe("2026-11-04");
    expect(statementPeriodFor("2026-12-03", 3)).toBe(start);
    expect(statementPeriodFor("2026-12-04", 3)).not.toBe(start);
  });

  it("clamps a closing day of 31 to the last day of a shorter month", () => {
    expect(statementClosingDateFor("2026-03-01", 31)).toBe("2026-03-31");
    expect(statementClosingDateFor("2026-02-01", 30)).toBe("2026-02-28");
  });

  it("the due date is the first due day after the closing date (assumed rule, not in the specs)", () => {
    expect(statementDueDateFor("2026-12-03", 10)).toBe("2026-12-10");
    expect(statementDueDateFor("2026-12-03", 2)).toBe("2027-01-02");
  });

  it("a cycle is open until its closing day, then closed, and paid only with a statement row", () => {
    const row = {
      periodStart: "2026-11-04",
      purchasesCents: -5000,
      purchaseCount: 1,
      paidAt: null,
      paidCents: null,
      importedTotalCents: null,
    };

    expect(buildCardStatement(row, 3, 10, "2026-12-03").status).toBe("open");
    expect(buildCardStatement(row, 3, 10, "2026-12-04").status).toBe("closed");
    expect(buildCardStatement({ ...row, paidAt: "2026-12-10", paidCents: -5000 }, 3, 10, "2026-12-04").status).toBe(
      "paid",
    );
  });

  it("only a closed, unpaid cycle with spend is payable", () => {
    const row = {
      periodStart: "2026-11-04",
      purchasesCents: -5000,
      purchaseCount: 1,
      paidAt: null,
      paidCents: null,
      importedTotalCents: null,
    };

    expect(buildCardStatement(row, 3, 10, "2026-12-03").payable).toBe(false);
    expect(buildCardStatement(row, 3, 10, "2026-12-04").payable).toBe(true);
    expect(buildCardStatement({ ...row, purchasesCents: 0 }, 3, 10, "2026-12-04").payable).toBe(false);
  });

  it("the difference is the imported total minus the purchases, and null without an import", () => {
    const row = {
      periodStart: "2026-10-04",
      purchasesCents: -10000,
      purchaseCount: 2,
      paidAt: null,
      paidCents: null,
      importedTotalCents: -9000,
    };

    expect(buildCardStatement(row, 3, 10, "2026-12-01")).toMatchObject({ type: "imported", differenceCents: 1000 });
    expect(buildCardStatement({ ...row, importedTotalCents: null }, 3, 10, "2026-12-01")).toMatchObject({
      type: "calculated",
      differenceCents: null,
    });
  });
});
