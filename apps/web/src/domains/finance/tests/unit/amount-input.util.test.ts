import { describe, expect, it } from "vitest";
import { centsToDecimal, parseAmountInput } from "@/domains/finance/utils/amount-input.util";

describe("parseAmountInput", () => {
  it("reads the pt-BR amounts a user types into integer cents", () => {
    expect(parseAmountInput("1.234,56")).toBe(123456);
    expect(parseAmountInput("42,5")).toBe(4250);
    expect(parseAmountInput("42")).toBe(4200);
  });

  it("refuses zero, blanks, letters and more than two decimals", () => {
    expect(parseAmountInput("0,00")).toBeNull();
    expect(parseAmountInput("")).toBeNull();
    expect(parseAmountInput("abc")).toBeNull();
    expect(parseAmountInput("1,234")).toBeNull();
  });

  it("refuses a dot decimal, which would otherwise be read as thousands (42.50 as 4250)", () => {
    expect(parseAmountInput("42.50")).toBeNull();
  });
});

describe("centsToDecimal", () => {
  it("writes the API decimal text with a dot and two digits", () => {
    expect(centsToDecimal(4250)).toBe("42.50");
    expect(centsToDecimal(5)).toBe("0.05");
  });
});
