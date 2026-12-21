import { describe, expect, it } from "vitest";
import { decimalToCents } from "@/domains/finance/utils/format.util";

describe("decimalToCents", () => {
  it("reads the API decimal text into integer cents without float drift", () => {
    expect(decimalToCents("1234.56")).toBe(123456);
    expect(decimalToCents("0.29")).toBe(29);
    expect(decimalToCents("-80.00")).toBe(-8000);
  });
});
