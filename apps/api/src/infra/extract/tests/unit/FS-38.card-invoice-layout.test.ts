import { describe, expect, it } from "vitest";
import { readStatement } from "@/infra/extract/pdf-statement.parser";

const INVOICE_HEADER = [
  "Fatura de dezembro de 2026",
  "Cartão final 1234",
  "Fechamento 02/12/2026",
  "Vencimento 10/12/2026",
  "Limite total 5.000,00",
  "Pagamento mínimo R$ 120,00",
];

describe("FS-38: card invoice layout (synthetic)", () => {
  it("the invoice header is not a transaction and does not fail the import", () => {
    const reading = readStatement(
      [...INVOICE_HEADER, "05/12/2026 PADARIA CENTRAL -42,50", "Total da fatura -42,50"].join("\n"),
    );

    expect(reading).toEqual({
      ok: true,
      rows: [{ purchaseDate: "2026-12-05", description: "PADARIA CENTRAL", amountCents: -4250 }],
      statementTotalCents: -4250,
    });
  });

  it("'Parcela N/M' stays in the description of its purchase", () => {
    const reading = readStatement(["05/12/2026 LOJA XYZ Parcela 2/5 -42,50", "Total da fatura -42,50"].join("\n"));

    expect(reading.ok && reading.rows).toEqual([
      { purchaseDate: "2026-12-05", description: "LOJA XYZ Parcela 2/5", amountCents: -4250 },
    ]);
  });

  it("'Parcela N/M' on its own line does not become a transaction", () => {
    const reading = readStatement(["05/12/2026 LOJA XYZ -42,50", "Parcela 2/5", "Total da fatura -42,50"].join("\n"));

    expect(reading.ok && reading.rows).toEqual([
      { purchaseDate: "2026-12-05", description: "LOJA XYZ", amountCents: -4250 },
    ]);
  });

  it("an estorno with an explicit + sign is a credit", () => {
    const reading = readStatement(
      ["05/12/2026 PADARIA CENTRAL -42,50", "10/12/2026 ESTORNO LOJA XYZ +42,50", "Total da fatura 0,00"].join("\n"),
    );

    expect(reading.ok && reading.rows.map((row) => row.amountCents)).toEqual([-4250, 4250]);
    expect(reading.ok && reading.statementTotalCents).toBe(0);
  });

  it("the invoice total closes with the signed sum of its lines", () => {
    const reading = readStatement(
      ["05/12/2026 PADARIA -42,50", "10/12/2026 ESTORNO LOJA +10,00", "Total da fatura -32,50"].join("\n"),
    );

    expect(reading.ok).toBe(true);
    if (!reading.ok) return;
    const sum = reading.rows.reduce((total, row) => total + row.amountCents, 0);
    expect(sum).toBe(reading.statementTotalCents);
  });

  it("the invoice total is the 'Total da fatura' line, not an earlier 'Total de compras'", () => {
    const reading = readStatement(
      ["Total de compras 1.000,00", "05/12/2026 PADARIA -42,50", "Total da fatura -42,50"].join("\n"),
    );

    expect(reading.ok && reading.statementTotalCents).toBe(-4250);
  });

  it("a purchase without sign inside an invoice fails with sinal-indeterminado", () => {
    const reading = readStatement(["05/12/2026 LOJA XYZ Parcela 2/5 42,50", "Total da fatura -42,50"].join("\n"));

    expect(reading).toEqual({ ok: false, error: "sinal-indeterminado" });
  });
});
