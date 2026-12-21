import { describe, expect, it } from "vitest";
import { validateCategoryName } from "@/domains/finance/utils/budget-category-name.util";

describe("validateCategoryName", () => {
  it("asks for 1 to 40 characters when the field is empty or only spaces", () => {
    expect(validateCategoryName("")).toBe("Use de 1 a 40 caracteres.");
    expect(validateCategoryName("   ")).toBe("Use de 1 a 40 caracteres.");
  });

  it("accepts a name of up to 40 characters, with accents", () => {
    expect(validateCategoryName("Combustível")).toBeNull();
    expect(validateCategoryName("a".repeat(40))).toBeNull();
  });

  it("rejects a name longer than 40 characters once trimmed", () => {
    expect(validateCategoryName("a".repeat(41))).toBe("Use de 1 a 40 caracteres.");
    expect(validateCategoryName(`  ${"a".repeat(40)}  `)).toBeNull();
  });
});
