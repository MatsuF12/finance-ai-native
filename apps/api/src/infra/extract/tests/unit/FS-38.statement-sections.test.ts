import { describe, expect, it } from "vitest";
import { PAGE_BREAK, readStatement } from "@/infra/extract/pdf-statement.parser";
import {
  SECTIONED_STATEMENT_PAGES,
  SECTIONED_STATEMENT_ROWS,
  withLine,
} from "@/infra/extract/tests/support/sectioned-statement.fixture";

const asText = (pages: readonly (readonly string[])[]) => pages.map((page) => page.join("\n")).join(PAGE_BREAK);

describe("FS-38: account statement with day sections closes against its own totals", () => {
  it("closes: sign comes from the section, undated lines take the section day, and the summary is totals", () => {
    const reading = readStatement(asText(SECTIONED_STATEMENT_PAGES));

    expect(reading).toEqual({ ok: true, rows: SECTIONED_STATEMENT_ROWS, statementTotalCents: 1000 });
  });

  it("the summary values are totals, not transactions: none of them becomes a row", () => {
    const reading = readStatement(asText(SECTIONED_STATEMENT_PAGES));

    expect(reading.ok && reading.rows.map((row) => row.amountCents)).toEqual([20000, 10000, -15000, -10000, -4000]);
  });

  it("the closing identity opening + yield + income - expense = closing is enforced", () => {
    const reading = readStatement(asText(withLine(SECTIONED_STATEMENT_PAGES, "111,50", "111,00")));

    expect(reading).toEqual({ ok: false, error: "conferencia-divergente" });
  });

  it("one day that differs from its transactions fails the whole statement", () => {
    const reading = readStatement(asText(withLine(SECTIONED_STATEMENT_PAGES, "total de saídas - 150,00", "total de saídas - 160,00")));

    expect(reading).toEqual({ ok: false, error: "conferencia-divergente" });
  });

  it("a mismatch in the period totals against the summary fails even when each day closes", () => {
    const reading = readStatement(asText(withLine(SECTIONED_STATEMENT_PAGES, "-290,00", "-280,00")));

    expect(reading).toEqual({ ok: false, error: "conferencia-divergente" });
  });

  it("a section layout without its five summary values is an invalid line", () => {
    const reading = readStatement("03 dez 2026 total de entradas + 0,00\nsaldo final\n0,00");

    expect(reading).toEqual({ ok: false, error: "invalid-statement-line" });
  });

  it("a section header without a day before it is an invalid line", () => {
    const reading = readStatement("total de entradas + 10,00\nLOJA\n10,00");

    expect(reading).toEqual({ ok: false, error: "invalid-statement-line" });
  });
});
