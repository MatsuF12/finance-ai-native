import { describe, expect, it } from "vitest";
import { validateCategoryName } from "@/domains/finance/utils/budget-category-name.util";

describe("validateCategoryName", () => {
  it("asks for a name when the field is empty or only spaces", () => {
    expect(validateCategoryName("")).toBe("Informe o nome da categoria.");
    expect(validateCategoryName("   ")).toBe("Informe o nome da categoria.");
  });

  it("accepts a name of up to 40 characters, with accents", () => {
    expect(validateCategoryName("Combustível")).toBeNull();
    expect(validateCategoryName("a".repeat(40))).toBeNull();
  });

  it("rejects a name longer than 40 characters once trimmed", () => {
    expect(validateCategoryName("a".repeat(41))).toBe("Use no máximo 40 caracteres.");
    expect(validateCategoryName(`  ${"a".repeat(40)}  `)).toBeNull();
  });
});
