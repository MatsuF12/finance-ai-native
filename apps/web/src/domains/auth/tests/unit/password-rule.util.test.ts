import { describe, expect, it } from "vitest";
import { checkPassword, isPasswordValid } from "@/domains/auth/utils/password-rule.util";

describe("password rule", () => {
  it("needs at least eight characters, one letter and one number", () => {
    expect(checkPassword("abcdefgh")).toEqual({ minLength: true, letter: true, number: false });
    expect(isPasswordValid("abcdefgh")).toBe(false);
  });

  it("accepts a password that meets all three checks, accents included", () => {
    expect(isPasswordValid("senha1234")).toBe(true);
    expect(isPasswordValid("açaí2026")).toBe(true);
  });

  it("refuses short passwords and passwords without a letter", () => {
    expect(isPasswordValid("abc123")).toBe(false);
    expect(isPasswordValid("12345678")).toBe(false);
  });
});
