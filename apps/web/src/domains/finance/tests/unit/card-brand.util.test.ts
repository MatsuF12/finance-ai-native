import { describe, expect, it } from "vitest";
import { cardBrandStyle, cardLook } from "@/domains/finance/utils/card-brand.util";

const GRAPHITE_BASE = "#4A4A4A";

describe("cardBrandStyle", () => {
  it("maps accented and extended issuer names to their brand", () => {
    expect(cardBrandStyle("Nubank").base).toBe("#820AD1");
    expect(cardBrandStyle("Itaú Unibanco").base).toBe("#EC7000");
    expect(cardBrandStyle("  mercado pago ").base).toBe("#009EE3");
  });

  it("matches Banco do Brasil by its full name or the BB sigla", () => {
    expect(cardBrandStyle("Banco do Brasil").base).toBe("#FCD500");
    expect(cardBrandStyle("BB").base).toBe("#FCD500");
  });

  it("falls back to graphite for null, blank or unknown issuers", () => {
    expect(cardBrandStyle(null).base).toBe(GRAPHITE_BASE);
    expect(cardBrandStyle("").base).toBe(GRAPHITE_BASE);
    expect(cardBrandStyle("Banco Sem Nome").base).toBe(GRAPHITE_BASE);
  });

  it("does not match a keyword inside another word", () => {
    expect(cardBrandStyle("Bbva").base).toBe(GRAPHITE_BASE);
  });
});

describe("cardLook", () => {
  it("gives the premium finish to Nubank Ultravioleta", () => {
    const look = cardLook("Ultravioleta", "Nubank");
    expect(look.premium).toBe(true);
    expect(look.brand.base).toBe("#820AD1");
  });

  it("keeps the premium finish when the issuer was not saved", () => {
    const look = cardLook("Nubank Ultravioleta", null);
    expect(look.premium).toBe(true);
    expect(look.brand.base).toBe("#820AD1");
  });

  it("does not make other cards premium", () => {
    expect(cardLook("Nubank", "Nubank").premium).toBe(false);
    expect(cardLook("Ultravioleta", "Itaú").premium).toBe(false);
    expect(cardLook("Cartão principal", null).premium).toBe(false);
  });
});
