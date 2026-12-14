import { describe, expect, it } from "vitest";
import { parseStatementRows, parseStatementTotal } from "@/infra/extract/pdf-statement.parser";

describe("FS-38: text-layer parser for statement lines", () => {
  it("reads date, description and signed amount in cents", () => {
    const rows = parseStatementRows("05/11/2026 PADARIA CENTRAL -42,50\n06/11/2026 SUPERMERCADO 1.234,56");

    expect(rows).toEqual([
      { purchaseDate: "2026-11-05", description: "PADARIA CENTRAL", amountCents: -4250 },
      { purchaseDate: "2026-11-06", description: "SUPERMERCADO", amountCents: 123456 },
    ]);
  });

  it("FS-38 negative test: two identical same-day lines are both returned", () => {
    const rows = parseStatementRows("05/11/2026 PADARIA CENTRAL -42,50\n05/11/2026 PADARIA CENTRAL -42,50");

    expect(rows).toHaveLength(2);
  });

  it("ignores lines that are not transactions", () => {
    expect(parseStatementRows("Extrato do cartao\nVencimento 10/12/2026")).toEqual([]);
  });

  it("reads the statement total from the total line", () => {
    expect(parseStatementTotal("Extrato\n05/11/2026 PADARIA -42,50\nTotal da fatura 1.234,56")).toBe(123456);
  });

  it("returns null when no total line exists", () => {
    expect(parseStatementTotal("05/11/2026 PADARIA -42,50")).toBeNull();
  });
});
