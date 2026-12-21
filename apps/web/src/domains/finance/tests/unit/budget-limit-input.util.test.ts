import { describe, expect, it } from "vitest";
import { limitToInput, maskAmount, normalizeLimit } from "@/domains/finance/utils/budget-limit-input.util";

describe("budget limit input", () => {
  it("masks digits as reais and centavos", () => {
    expect(maskAmount("123456")).toBe("1.234,56");
    expect(maskAmount("5")).toBe("0,05");
    expect(maskAmount("")).toBe("");
  });

  it("turns a stored decimal into the masked input value", () => {
    expect(limitToInput("800.00")).toBe("800,00");
    expect(limitToInput("")).toBe("");
  });

  it("normalizes a masked amount back to a decimal, or null when invalid", () => {
    expect(normalizeLimit("1.234,56")).toBe("1234.56");
    expect(normalizeLimit("800.5")).toBe("800.5");
    expect(normalizeLimit("")).toBeNull();
    expect(normalizeLimit("abc")).toBeNull();
  });
});
