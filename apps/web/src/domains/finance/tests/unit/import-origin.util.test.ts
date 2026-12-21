import { describe, expect, it } from "vitest";
import { importOriginOf, isoDateToBr } from "@/domains/finance/utils/import-origin.util";
import type { CardItem } from "@/domains/finance/types/finance-api.types";

const CARD_ID = "44444444-4444-4444-8444-444444444444";
const cards = [{ id: CARD_ID, name: "Nubank Ultravioleta", account_id: null } as CardItem];

describe("importOriginOf (review header)", () => {
  it("names a bank statement when no card is linked", () => {
    const origin = importOriginOf({ card_id: null, period_start: null, period_end: null }, cards);

    expect(origin).toBe("Extrato bancário");
  });

  it("shows the card and the cycle the PDF covers", () => {
    const origin = importOriginOf({ card_id: CARD_ID, period_start: "2026-12-05", period_end: "2027-01-04" }, cards);

    expect(origin).toBe("Cartão Nubank Ultravioleta · ciclo 05/12/2026 a 04/01/2027");
  });

  it("falls back to a generic card name while the card list is not loaded", () => {
    const origin = importOriginOf({ card_id: CARD_ID, period_start: "2026-12-05", period_end: null }, null);

    expect(origin).toBe("Cartão vinculado · ciclo 05/12/2026");
  });
});

describe("isoDateToBr", () => {
  it("keeps the day as written, without a time zone shift", () => {
    expect(isoDateToBr("2026-01-01")).toBe("01/01/2026");
  });
});
