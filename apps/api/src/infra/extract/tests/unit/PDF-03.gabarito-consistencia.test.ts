import { describe, expect, it } from "vitest";
import {
  carregarCasos,
  resumoImpresso,
  secoesImpressas,
  totaisImpressos,
  type ProvaCaso,
} from "@/app/tests/support/pdf-03-prova.support";

const casos = carregarCasos();

function somaDosLancamentos(caso: ProvaCaso): number {
  return (caso.gabarito.lancamentos ?? []).reduce((total, linha) => total + linha.amountCents, 0);
}

describe("PDF-03 prova: o gabarito é consistente com o resumo de cada fixture", () => {
  it("carrega os 11 cenários, cada um com fixture e gabarito", () => {
    expect(casos.map((caso) => caso.gabarito.id)).toEqual([
      "ACC-01",
      "CAR-01",
      "CAR-02",
      "FAL-01",
      "FAL-02",
      "FAL-03",
      "FAL-04",
      "FAL-05",
      "VAR-01",
      "VAR-02",
      "VAR-03",
    ]);
    expect(casos.every((caso) => caso.fixture.id === caso.gabarito.id)).toBe(true);
  });

  describe.each(casos)("$gabarito.id", (caso) => {
    const { fixture, gabarito } = caso;

    it("o total do gabarito é a soma dos lançamentos (quando há lançamentos no gabarito)", () => {
      if (gabarito.lancamentos === undefined) return;
      expect(somaDosLancamentos(caso), `${gabarito.id}: soma dos lançamentos`).toBe(gabarito.statementTotalCents);
    });

    it("o total impresso na fixture bate com o gabarito, ou diverge só nos casos de conferência", () => {
      const impressos = totaisImpressos(fixture.pages);
      if (impressos.length === 0) return;
      const [impresso] = impressos;
      const esperaDivergencia = gabarito.resultado === "erro" && gabarito.erroEsperado === "conferencia-divergente";
      if (esperaDivergencia && gabarito.linhaDefeituosa?.startsWith("Total")) {
        expect(impresso, `${gabarito.id}: total impresso deveria divergir da soma`).not.toBe(
          gabarito.statementTotalCents,
        );
        return;
      }
      expect(impresso, `${gabarito.id}: total impresso`).toBe(gabarito.statementTotalCents);
    });

    it("os subtotais de seção impressos batem com o gabarito, exceto no caso de seção divergente", () => {
      if (gabarito.secoes === undefined) return;
      const impressas = secoesImpressas(fixture.pages);
      expect(impressas.length, `${gabarito.id}: quantidade de seções impressas`).toBe(gabarito.secoes.length);
      const esperadas = gabarito.secoes.map((secao) => ({ tipo: secao.tipo, totalCents: secao.totalCents }));
      if (gabarito.resultado === "erro") {
        expect(impressas, `${gabarito.id}: a seção divergente precisa divergir`).not.toEqual(esperadas);
        return;
      }
      expect(impressas, `${gabarito.id}: subtotais de seção`).toEqual(esperadas);
    });

    it("cada seção do gabarito fecha com a soma das linhas do mesmo dia e sinal", () => {
      if (gabarito.secoes === undefined || gabarito.lancamentos === undefined) return;
      for (const secao of gabarito.secoes) {
        const soma = gabarito.lancamentos
          .filter(
            (linha) =>
              linha.purchaseDate === secao.dia &&
              (secao.tipo === "entradas" ? linha.amountCents > 0 : linha.amountCents < 0),
          )
          .reduce((total, linha) => total + Math.abs(linha.amountCents), 0);
        expect(soma, `${gabarito.id}: ${secao.dia} ${secao.tipo}`).toBe(secao.totalCents);
      }
    });

    it("o resumo do extrato fecha: saldo inicial + rendimento + entradas + saídas = saldo final", () => {
      if (gabarito.resumo === undefined) return;
      const { saldoInicial, rendimento, entradas, saidas, saldoFinal } = gabarito.resumo;
      expect(saldoInicial + rendimento + entradas + saidas, `${gabarito.id}: identidade do saldo`).toBe(saldoFinal);
      expect(entradas + saidas, `${gabarito.id}: entradas + saídas = total da conferência`).toBe(
        gabarito.statementTotalCents,
      );
    });

    it("os valores do resumo impresso são os do gabarito, na mesma ordem", () => {
      if (gabarito.resumo === undefined) return;
      const { saldoInicial, rendimento, entradas, saidas, saldoFinal } = gabarito.resumo;
      expect(resumoImpresso(fixture.pages), `${gabarito.id}: resumo impresso`).toEqual([
        saldoInicial,
        rendimento,
        entradas,
        saidas,
        saldoFinal,
      ]);
    });

    it("a linha defeituosa declarada existe na fixture, literalmente", () => {
      if (gabarito.resultado !== "erro") return;
      const linhas = fixture.pages.flat().map((line) => line.trim());
      expect(linhas, `${gabarito.id}: linha defeituosa`).toContain(gabarito.linhaDefeituosa);
    });
  });
});
