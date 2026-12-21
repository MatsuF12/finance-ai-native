import { describe, expect, it } from "vitest";
import { statementText } from "@/domains/rag/sources/user-documents/statement-text";

describe("statementText", () => {
  it("gera uma linha por transação com tipo, período e número da linha", () => {
    const text = statementText({
      kind: "card",
      periodStart: "2026-11-01",
      periodEnd: "2026-11-30",
      lines: [
        { linePosition: 1, purchaseDate: "2026-11-05", description: "PADARIA CENTRAL", amountCents: -4250 },
        { linePosition: 2, purchaseDate: "2026-11-07", description: "ESTORNO", amountCents: 1000 },
      ],
    });

    expect(text.split("\n")).toEqual([
      "[tipo cartão | período 2026-11-01 a 2026-11-30 | linha 1] 2026-11-05 PADARIA CENTRAL -42,50",
      "[tipo cartão | período 2026-11-01 a 2026-11-30 | linha 2] 2026-11-07 ESTORNO 10,00",
    ]);
  });

  it("usa tipo conta e marca ausência de período", () => {
    const text = statementText({
      kind: "account",
      periodStart: null,
      periodEnd: null,
      lines: [{ linePosition: 1, purchaseDate: "2026-11-05", description: "PIX", amountCents: 0 }],
    });

    expect(text).toBe("[tipo conta | período sem período | linha 1] 2026-11-05 PIX 0,00");
  });

  it("inclui a página quando ela estiver disponível", () => {
    const text = statementText({
      kind: "card",
      periodStart: null,
      periodEnd: null,
      lines: [{ linePosition: 3, page: 2, purchaseDate: "2026-11-05", description: "LOJA", amountCents: -10005 }],
    });

    expect(text).toBe("[tipo cartão | período sem período | linha 3 | página 2] 2026-11-05 LOJA -100,05");
  });

  it("devolve texto vazio quando não há linhas", () => {
    expect(statementText({ kind: "account", periodStart: null, periodEnd: null, lines: [] })).toBe("");
  });
});
