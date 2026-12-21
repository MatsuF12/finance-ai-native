import { describe, expect, it } from "vitest";
import { classificationLabelOf, transferLabelOf } from "@/domains/finance/utils/movement-label.util";
import type { AccountMovementItem } from "@/domains/finance/types/finance-api.types";

function movement(
  overrides: Partial<AccountMovementItem> = {},
  transfer: Partial<NonNullable<AccountMovementItem["transfer"]>> | null = {},
): AccountMovementItem {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    type: "transfer",
    purchase_date: "2026-11-05",
    description: "Transferência",
    amount: "-100.00",
    category: null,
    transfer:
      transfer === null
        ? null
        : {
            id: "22222222-2222-4222-8222-222222222222",
            type: "internal",
            status: "matched",
            classification_origin: "inferred",
            counterpart_account_id: "33333333-3333-4333-8333-333333333333",
            counterpart_account_name: "Poupança",
            ...transfer,
          },
    ...overrides,
  } as AccountMovementItem;
}

describe("transferLabelOf", () => {
  it("names the counterpart and the direction: an outflow goes to it", () => {
    expect(transferLabelOf(movement())).toBe("Transferência para Poupança");
  });

  it("an inflow comes from the counterpart", () => {
    expect(transferLabelOf(movement({ amount: "100.00" }))).toBe("Transferência de Poupança");
  });

  it("a leg with no pair yet says so", () => {
    expect(transferLabelOf(movement({}, { counterpart_account_name: null, status: "pending" }))).toBe(
      "Transferência aguardando o par",
    );
  });

  it("a movement that is not a transfer has no label", () => {
    expect(transferLabelOf(movement({}, null))).toBeNull();
  });
});

describe("classificationLabelOf", () => {
  it("shows the type and how it was classified", () => {
    expect(classificationLabelOf(movement())).toBe("interna, pareada automaticamente");
  });

  it("a manual classification says the user made it", () => {
    expect(classificationLabelOf(movement({}, { type: "external", classification_origin: "manual" }))).toBe(
      "externa, classificada por você",
    );
  });

  it("a leg without a type is not classified yet", () => {
    expect(classificationLabelOf(movement({}, { type: null, classification_origin: "pending" }))).toBe(
      "Não classificada, a classificar",
    );
  });
});
