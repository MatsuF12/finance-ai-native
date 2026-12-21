import { describe, expect, it } from "vitest";
import { parseStatement, parseStatementRows, parseStatementTotal } from "@/infra/extract/pdf-statement.parser";

describe("FS-38: text-layer parser reads the Nubank account statement layout", () => {
  it("reads 'DD MMM YYYY' dates and a separate +/- sign before the amount", () => {
    const rows = parseStatementRows(
      ["01 DEZ 2026 TRANSFERENCIA EXEMPLO + 1.234,56", "03 DEZ 2026 LOJA EXEMPLO - 42,50"].join("\n"),
    );

    expect(rows).toEqual([
      { purchaseDate: "2026-12-01", description: "TRANSFERENCIA EXEMPLO", amountCents: 123456 },
      { purchaseDate: "2026-12-03", description: "LOJA EXEMPLO", amountCents: -4250 },
    ]);
  });

  it("keeps the DD/MM/YYYY and attached-sign layouts working", () => {
    const rows = parseStatementRows("05/11/2026 PADARIA CENTRAL -42,50");

    expect(rows).toEqual([{ purchaseDate: "2026-11-05", description: "PADARIA CENTRAL", amountCents: -4250 }]);
  });

  it("FS-38 negative test: an unknown month abbreviation is not a transaction", () => {
    const parsed = parseStatement("01 XYZ 2026 LOJA EXEMPLO - 42,50");

    expect(parsed.rows).toEqual([]);
    expect(parsed.unrecognizedLines).toBe(1);
  });

  it("a value line without its own date is not given the date of the line above", () => {
    const parsed = parseStatement(
      [
        "01 DEZ 2026 LOJA EXEMPLO - 42,50",
        "- 1.000,00",
        "02 DEZ 2026 OUTRA LOJA + 10,00",
        "SEM DATA PROPRIA - 5,00",
      ].join("\n"),
    );

    expect(parsed.unrecognizedLines).toBe(2);
    expect(parsed.rows).toEqual([
      { purchaseDate: "2026-12-01", description: "LOJA EXEMPLO", amountCents: -4250 },
      { purchaseDate: "2026-12-02", description: "OUTRA LOJA", amountCents: 1000 },
    ]);
  });

  it("a description broken across two lines joins the date line with its value line", () => {
    const parsed = parseStatement(["05/12/2026 LOJA DE ROUPAS", "EXEMPLO FILIAL 2 -150,00"].join("\n"));

    expect(parsed.unrecognizedLines).toBe(0);
    expect(parsed.rows).toEqual([
      { purchaseDate: "2026-12-05", description: "LOJA DE ROUPAS EXEMPLO FILIAL 2", amountCents: -15000 },
    ]);
  });

  it("FS-38 negative test: a value line before any date is counted, not saved", () => {
    const parsed = parseStatement("LOJA EXEMPLO - 1,00\n01 DEZ 2026 OUTRA LOJA - 42,50");

    expect(parsed.unrecognizedLines).toBe(1);
    expect(parsed.rows).toEqual([{ purchaseDate: "2026-12-01", description: "OUTRA LOJA", amountCents: -4250 }]);
  });

  it("ignores only the explicit header, total, balance and R$ lines", () => {
    const parsed = parseStatement(
      ["Extrato da conta exemplo", "R$ 1.234,56", "Saldo anterior 100,00", "Total 200,00"].join("\n"),
    );

    expect(parsed).toEqual({ rows: [], unrecognizedLines: 0 });
  });

  it("reads the statement total when the amount has a currency prefix", () => {
    expect(parseStatementTotal("Extrato\nTotal R$ 1.234,56")).toBe(123456);
  });
});
