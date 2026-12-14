import { describe, expect, it } from "vitest";
import { statementRowsSchema } from "@/infra/extract/statement-row.types";

const VALID = { purchaseDate: "2026-02-28", description: "PADARIA CENTRAL", amountCents: -4250 };

describe("FS-38: a parsed statement line is a real date, a description and integer cents", () => {
  it("accepts a valid line and trims the description", () => {
    const result = statementRowsSchema.safeParse([{ ...VALID, description: "  PADARIA  " }]);

    expect(result.success).toBe(true);
    expect(result.success && result.data[0]?.description).toBe("PADARIA");
  });

  it.each(["2026-02-31", "2026-04-31", "2025-02-29", "2026-13-01"])(
    "FS-38 negative test: %s is not a calendar date and fails",
    (purchaseDate) => {
      expect(statementRowsSchema.safeParse([{ ...VALID, purchaseDate }]).success).toBe(false);
    },
  );

  it("accepts 29 February in a leap year", () => {
    expect(statementRowsSchema.safeParse([{ ...VALID, purchaseDate: "2028-02-29" }]).success).toBe(true);
  });

  it("FS-38 negative test: fractional cents and an empty description fail", () => {
    expect(statementRowsSchema.safeParse([{ ...VALID, amountCents: -42.5 }]).success).toBe(false);
    expect(statementRowsSchema.safeParse([{ ...VALID, description: "   " }]).success).toBe(false);
  });
});
