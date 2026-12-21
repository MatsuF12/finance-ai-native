import { describe, expect, it } from "vitest";
import { cardsForAccount, invoiceFieldsOf, pdfFromDrop } from "@/domains/finance/utils/invoice-selection.util";
import type { CardItem } from "@/domains/finance/types/finance-api.types";

const ACCOUNT_A = "11111111-1111-4111-8111-111111111111";
const ACCOUNT_B = "22222222-2222-4222-8222-222222222222";

function card(id: string, accountId: string | null): CardItem {
  return { id, name: id, account_id: accountId } as CardItem;
}

describe("invoiceFieldsOf", () => {
  it("no card means a bank statement, with no card fields", () => {
    expect(invoiceFieldsOf({ cardId: "", cycle: "" })).toEqual({ ok: true, fields: null });
  });

  it("a card needs its cycle as a date, sent with the card", () => {
    expect(invoiceFieldsOf({ cardId: "card-1", cycle: "2026-11-04" })).toEqual({
      ok: true,
      fields: { card_id: "card-1", statement_period: "2026-11-04" },
    });
  });

  it("a card without a cycle is refused in the browser", () => {
    expect(invoiceFieldsOf({ cardId: "card-1", cycle: "" })).toEqual({
      ok: false,
      message: "Informe o início do ciclo da fatura.",
    });
  });
});

describe("cardsForAccount", () => {
  it("offers the cards of this account and the unlinked ones, never another account's card", () => {
    const cards = [card("mine", ACCOUNT_A), card("other", ACCOUNT_B), card("loose", null)];

    expect(cardsForAccount(cards, ACCOUNT_A).map((item) => item.id)).toEqual(["mine", "loose"]);
  });
});

describe("pdfFromDrop", () => {
  it("takes the first PDF and ignores other files", () => {
    const text = new File(["x"], "nota.txt", { type: "text/plain" });
    const pdf = new File(["%PDF"], "fatura.pdf", { type: "application/pdf" });

    expect(pdfFromDrop([text, pdf])).toBe(pdf);
  });

  it("a drop without a PDF gives nothing", () => {
    expect(pdfFromDrop([new File(["x"], "nota.txt", { type: "text/plain" })])).toBeNull();
  });
});
