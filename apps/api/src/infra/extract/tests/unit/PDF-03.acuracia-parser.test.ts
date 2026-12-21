import { describe, expect, it } from "vitest";
import { readStatement } from "@/infra/extract/pdf-statement.parser";
import {
  carregarCasos,
  paginasParaTexto,
  type ProvaGabarito,
  type ProvaLancamento,
} from "@/app/tests/support/pdf-03-prova.support";

const esperadoDoResultado = (gabarito: ProvaGabarito) => (gabarito.resultado === "ok" ? "ok" : gabarito.erroEsperado);

function divergencias(obtidas: readonly ProvaLancamento[], esperadas: readonly ProvaLancamento[]): string[] {
  const erros: string[] = [];
  esperadas.forEach((esperada, index) => {
    const obtida = obtidas[index];
    const numero = index + 1;
    if (obtida === undefined) {
      erros.push(
        `linha ${numero}: ausente (esperado ${esperada.purchaseDate} "${esperada.description}" ${esperada.amountCents})`,
      );
      return;
    }
    if (obtida.purchaseDate !== esperada.purchaseDate) {
      erros.push(`linha ${numero}: data ${obtida.purchaseDate}, esperado ${esperada.purchaseDate}`);
    }
    if (obtida.description !== esperada.description) {
      erros.push(`linha ${numero}: descrição "${obtida.description}", esperado "${esperada.description}"`);
    }
    if (obtida.amountCents !== esperada.amountCents) {
      erros.push(`linha ${numero}: valor ${obtida.amountCents}, esperado ${esperada.amountCents}`);
    }
  });
  if (obtidas.length > esperadas.length) {
    erros.push(`${obtidas.length - esperadas.length} linha(s) a mais que o gabarito`);
  }
  return erros;
}

describe("PDF-03 acurácia do parser: linha a linha contra o gabarito", () => {
  for (const { fixture, gabarito } of carregarCasos()) {
    it(`${gabarito.id} ${fixture.descricao}`, () => {
      const reading = readStatement(paginasParaTexto(fixture.pages));
      const outcome = reading.ok ? "ok" : reading.error;
      const detalhe = reading.ok
        ? `ok com ${reading.rows.length} linhas e total ${reading.statementTotalCents}`
        : `erro ${reading.error}`;

      expect(outcome, `${gabarito.id}: parser retornou ${detalhe} (esperado ${esperadoDoResultado(gabarito)})`).toBe(
        esperadoDoResultado(gabarito),
      );
      if (gabarito.resultado === "erro" || !reading.ok || gabarito.lancamentos === undefined) return;

      expect(reading.rows.length, `${gabarito.id}: quantidade de lançamentos`).toBe(gabarito.lancamentos.length);
      expect(
        divergencias(
          reading.rows.map((row) => ({
            purchaseDate: row.purchaseDate,
            description: row.description,
            amountCents: row.amountCents,
          })),
          gabarito.lancamentos,
        ),
        `${gabarito.id}: divergências linha a linha`,
      ).toEqual([]);
      expect(reading.statementTotalCents, `${gabarito.id}: total do arquivo`).toBe(gabarito.statementTotalCents);
    });
  }
});
