import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const PAGE_BREAK_TEXT = "\f";

export interface ProvaLancamento {
  purchaseDate: string;
  description: string;
  amountCents: number;
}

export interface ProvaSecao {
  dia: string;
  tipo: "entradas" | "saidas";
  totalCents: number;
}

export interface ProvaResumo {
  saldoInicial: number;
  rendimento: number;
  entradas: number;
  saidas: number;
  saldoFinal: number;
}

export interface ProvaGabarito {
  id: string;
  tipo: "extrato" | "fatura";
  resultado: "ok" | "erro";
  erroEsperado?: string;
  linhaDefeituosa?: string;
  cartao?: { periodoCiclo: string; closing_day: number; due_day: number };
  statementTotalCents: number;
  lancamentos?: ProvaLancamento[];
  secoes?: ProvaSecao[];
  resumo?: ProvaResumo;
}

export interface ProvaFixture {
  id: string;
  descricao: string;
  pages: string[][];
}

export interface ProvaCaso {
  fixture: ProvaFixture;
  gabarito: ProvaGabarito;
}

const DIRECTORY = fileURLToPath(new URL("../../../infra/extract/tests/fixtures/pdf-03/", import.meta.url));

export function carregarCasos(): ProvaCaso[] {
  return readdirSync(DIRECTORY)
    .filter((name) => name.endsWith(".fixture.json"))
    .sort()
    .map((name) => {
      const base = name.replace(".fixture.json", "");
      return {
        fixture: JSON.parse(readFileSync(`${DIRECTORY}${name}`, "utf8")) as ProvaFixture,
        gabarito: JSON.parse(readFileSync(`${DIRECTORY}${base}.gabarito.json`, "utf8")) as ProvaGabarito,
      };
    });
}

export function paginasParaTexto(pages: readonly (readonly string[])[]): string {
  return pages.map((page) => page.join("\n")).join(PAGE_BREAK_TEXT);
}

const VALOR_IMPRESSO = /^([+-]?)\s*(\d{1,3}(?:\.\d{3})*),(\d{2})$/;
const VALOR_NO_FIM = /(?:^|\s)([+-]?\s*\d{1,3}(?:\.\d{3})*,\d{2})$/;
const SECAO_IMPRESSA = /total de (entradas|sa[ií]das)\s+[+-]\s*\d/i;

export function valorEmCentavos(texto: string): number | null {
  const match = VALOR_IMPRESSO.exec(texto.trim());
  if (match === null) return null;
  const [, sinal = "", inteiro = "", centavos = ""] = match;
  const valor = Number(inteiro.replaceAll(".", "")) * 100 + Number(centavos);
  return sinal === "-" ? -valor : valor;
}

function todasAsLinhas(pages: readonly (readonly string[])[]): string[] {
  return pages.flat().map((line) => line.trim());
}

// Total impresso no rodapé ("Total da fatura -382,40", "Total do período 244,10"); ignora subtotais de seção.
export function totaisImpressos(pages: readonly (readonly string[])[]): number[] {
  return todasAsLinhas(pages).flatMap((line) => {
    if (!/^total\b/i.test(line) || SECAO_IMPRESSA.test(line)) return [];
    const valor = VALOR_NO_FIM.exec(line)?.[1];
    const cents = valor === undefined ? null : valorEmCentavos(valor);
    return cents === null ? [] : [cents];
  });
}

// Subtotais de seção impressos ("total de entradas + 300,00"), na ordem do arquivo.
export function secoesImpressas(
  pages: readonly (readonly string[])[],
): { tipo: "entradas" | "saidas"; totalCents: number }[] {
  return todasAsLinhas(pages).flatMap((line) => {
    const match = /total de (entradas|sa[ií]das)\s+([+-])\s*(\d{1,3}(?:\.\d{3})*,\d{2})$/i.exec(line);
    if (match === null) return [];
    const [, tipo = "", , valor = ""] = match;
    const cents = valorEmCentavos(valor);
    if (cents === null) return [];
    const tipoNormalizado: "entradas" | "saidas" = tipo.toLowerCase().startsWith("entr") ? "entradas" : "saidas";
    return [{ tipo: tipoNormalizado, totalCents: Math.abs(cents) }];
  });
}

// Valores soltos do bloco de resumo, antes da primeira seção datada.
export function resumoImpresso(pages: readonly (readonly string[])[]): number[] {
  const firstPage = pages[0] ?? [];
  const values: number[] = [];
  for (const raw of firstPage) {
    const line = raw.trim();
    if (/^\d{2}\s+\w+\s+\d{4}\s+total de/i.test(line) || SECAO_IMPRESSA.test(line)) break;
    const cents = valorEmCentavos(line);
    if (cents !== null) values.push(cents);
  }
  return values;
}
