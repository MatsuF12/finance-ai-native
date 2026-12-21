import { describe, expect, it } from "vitest";
import { nextMissingField } from "@/domains/ai/conversation/next-missing-field";

describe("nextMissingField", () => {
  it("asks for the name first on an empty draft", () => {
    expect(nextMissingField({})).toBe("name");
  });

  it("follows the fixed order: name, issuer, closing day, due day", () => {
    expect(nextMissingField({ name: "Nubank" })).toBe("issuer");
    expect(nextMissingField({ name: "Nubank", issuer: "Nu Pagamentos" })).toBe("closingDay");
    expect(nextMissingField({ name: "Nubank", issuer: "Nu Pagamentos", closingDay: 3 })).toBe("dueDay");
  });

  it("skips optional fields", () => {
    expect(nextMissingField({ name: "Nubank", issuer: "Nu Pagamentos", closingDay: 3, dueDay: 10 })).toBeNull();
    expect(
      nextMissingField({ name: "Nubank", issuer: "Nu Pagamentos", closingDay: 3, dueDay: 10, limitCents: 500000 }),
    ).toBeNull();
  });

  it("returns the first gap when a later field is set", () => {
    expect(nextMissingField({ name: "Nubank", closingDay: 3, dueDay: 10 })).toBe("issuer");
  });
});
