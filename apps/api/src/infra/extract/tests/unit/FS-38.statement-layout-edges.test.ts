import { describe, expect, it } from "vitest";
import { parseStatement, readStatement } from "@/infra/extract/pdf-statement.parser";

const UNDATED = "Lançamento sem descrição no extrato";

describe("FS-38: statement line edge cases", () => {
  it("a dated line without description keeps its separate sign", () => {
    const parsed = parseStatement(["04 DEZ 2026 + 10,00", "04 DEZ 2026 - 5,00"].join("\n"));

    expect(parsed.rows).toEqual([
      { purchaseDate: "2026-12-04", description: UNDATED, amountCents: 1000 },
      { purchaseDate: "2026-12-04", description: UNDATED, amountCents: -500 },
    ]);
  });

  it("a dated line without description and without sign is not positive by default: the import fails", () => {
    expect(readStatement("04 DEZ 2026 10,00")).toEqual({ ok: false, error: "sinal-indeterminado" });
  });

  it("a dated line with a description ending in a sign-like word keeps the description", () => {
    expect(parseStatement("04 DEZ 2026 PAGAMENTO + 10,00").rows).toEqual([
      { purchaseDate: "2026-12-04", description: "PAGAMENTO", amountCents: 1000 },
    ]);
  });

  it("the summary block before the first dated line stays unrecognized", () => {
    const parsed = parseStatement(["ENTRADAS + 1.000,00", "SAIDAS - 200,00", "01 DEZ 2026 LOJA - 42,50"].join("\n"));

    expect(parsed.unrecognizedLines).toBe(2);
    expect(parsed.rows).toEqual([{ purchaseDate: "2026-12-01", description: "LOJA", amountCents: -4250 }]);
  });
});
