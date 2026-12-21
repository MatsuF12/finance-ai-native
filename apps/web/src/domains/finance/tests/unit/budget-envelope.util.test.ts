import { describe, expect, it } from "vitest";
import { envelopesOf, envelopeTitleOf, spentPercentOf } from "@/domains/finance/utils/budget-envelope.util";
import { budgetCategoryOf, categoryOf } from "@/domains/finance/tests/support/finance-fixtures";

describe("envelopesOf", () => {
  it("shows every category name from the API, in order, even without a limit yet (FS-18)", () => {
    const envelopes = envelopesOf(
      ["food", "transport", "housing"],
      [budgetCategoryOf({ category: "transport", limit: "300.00" })],
      [categoryOf()],
    );

    expect(envelopes.map((envelope) => envelope.category)).toEqual(["food", "transport", "housing"]);
    expect(envelopes[0]?.budget).toBeNull();
    expect(envelopes[0]?.position?.category).toBe("food");
    expect(envelopes[1]?.budget?.limit).toBe("300.00");
    expect(envelopes[2]?.budget).toBeNull();
    expect(envelopes[2]?.position).toBeNull();
  });

  it("keeps a custom category name from the API as its own envelope", () => {
    const envelopes = envelopesOf(["food", "Combustível"], [budgetCategoryOf({ category: "Combustível", limit: "300.00" })], []);

    expect(envelopes.map((envelope) => envelope.category)).toEqual(["food", "Combustível"]);
    expect(envelopes[1]?.budget?.limit).toBe("300.00");
  });
});

describe("envelopeTitleOf", () => {
  it("uses the Portuguese label for the initial categories", () => {
    expect(envelopeTitleOf("food")).toBe("Alimentação");
    expect(envelopeTitleOf("transport")).toBe("Transporte");
    expect(envelopeTitleOf("housing")).toBe("Moradia");
  });

  it("shows a custom category with the name the user typed", () => {
    expect(envelopeTitleOf("Combustível")).toBe("Combustível");
  });
});

describe("spentPercentOf", () => {
  it("is zero without a positive limit, so no division by zero", () => {
    expect(spentPercentOf(0, 100)).toBe(0);
  });

  it("caps the bar at 100 percent when spending passes the limit", () => {
    expect(spentPercentOf(10000, 15000)).toBe(100);
    expect(spentPercentOf(20000, 5000)).toBe(25);
  });
});
