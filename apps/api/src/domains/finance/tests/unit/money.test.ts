import { describe, expect, it } from "vitest";
import { formatCentsToDecimal, parseDecimalToCents } from "@/domains/finance";

describe("parseDecimalToCents", () => {
  it.each([
    ["0", 0],
    ["10", 1000],
    ["10.5", 1050],
    ["10.50", 1050],
    ["0.01", 1],
    ["-10.05", -1005],
    ["-0.01", -1],
    ["-0.00", 0],
    ["999999999999.99", 99_999_999_999_999],
  ])("parses %s as %i cents", (value, cents) => {
    expect(parseDecimalToCents(value)).toEqual({ ok: true, value: cents });
  });

  it.each(["0.005", "1.999", "-0.001", "10.500", "1.234", "0.0001"])(
    "rejects %s: more than 2 decimals is an error, not rounded",
    (value) => {
      expect(parseDecimalToCents(value)).toEqual({ ok: false, error: "invalid-decimal" });
    },
  );

  it.each(["1000000000000", "1000000000000.00", "-1234567890123", "999999999999.995"])(
    "rejects %s: more than 12 integer digits does not fit numeric(14,2)",
    (value) => {
      expect(parseDecimalToCents(value)).toEqual({ ok: false, error: "invalid-decimal" });
    },
  );

  it.each(["", "abc", "1,50", "1.", ".5", "1e3", " 10", "+10", "--1"])("rejects malformed %j", (value) => {
    expect(parseDecimalToCents(value)).toEqual({ ok: false, error: "invalid-decimal" });
  });
});

describe("formatCentsToDecimal", () => {
  it.each([
    [0, "0.00"],
    [5, "0.05"],
    [1050, "10.50"],
    [-5, "-0.05"],
    [-1005, "-10.05"],
    [99_999_999_999_999, "999999999999.99"],
  ])("formats %i cents as %s", (cents, value) => {
    expect(formatCentsToDecimal(cents)).toBe(value);
  });

  it("round-trips with parseDecimalToCents", () => {
    for (const cents of [0, 1, 99, 100, 123_456, -987_654_321]) {
      expect(parseDecimalToCents(formatCentsToDecimal(cents))).toEqual({ ok: true, value: cents });
    }
  });
});
