import { describe, expect, it } from "vitest";
import { readStatement } from "@/infra/extract/pdf-statement.parser";

describe("FS-38: legacy statement lines must carry an explicit sign", () => {
  it("imports a legacy layout when every line has its own sign", () => {
    const reading = readStatement("01 DEZ 2026 LOJA EXEMPLO + 10,00\n02 DEZ 2026 PADARIA - 5,00");

    expect(reading).toEqual({
      ok: true,
      rows: [
        { purchaseDate: "2026-12-01", description: "LOJA EXEMPLO", amountCents: 1000 },
        { purchaseDate: "2026-12-02", description: "PADARIA", amountCents: -500 },
      ],
      statementTotalCents: null,
    });
  });

  it("a legacy line without sign and without section fails with sinal-indeterminado", () => {
    const reading = readStatement("05/11/2026 PADARIA CENTRAL 42,50\n05/11/2026 MERCADO -10,00");

    expect(reading).toEqual({ ok: false, error: "sinal-indeterminado" });
  });

  it("a single unsigned line among signed ones is enough to fail the whole statement", () => {
    const reading = readStatement("01 DEZ 2026 LOJA + 10,00\n02 DEZ 2026 ESTORNO 10,00");

    expect(reading).toEqual({ ok: false, error: "sinal-indeterminado" });
  });

  it("an unsigned total line is not a transaction and does not trigger the sign rule", () => {
    const reading = readStatement("01 DEZ 2026 LOJA + 42,50\nTotal da fatura 42,50");

    expect(reading).toEqual({
      ok: true,
      rows: [{ purchaseDate: "2026-12-01", description: "LOJA", amountCents: 4250 }],
      statementTotalCents: 4250,
    });
  });
});
