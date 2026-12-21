const HEADER = [
  "Nome Exemplo",
  "CPF 000.000.000-00",
  "Conta 0000000-0",
  "01 de dezembro de 2026 a 19 de dezembro de 2026 em R$",
];

export const SECTIONED_STATEMENT_PAGES: readonly (readonly string[])[] = [
  [
    ...HEADER,
    "saldo final do período",
    "R$ 111,50",
    "saldo inicial",
    "rendimento líquido",
    "total de entradas",
    "total de saídas",
    "saldo final",
    "100,00",
    "+1,50",
    "+300,00",
    "-290,00",
    "111,50",
    "03 dez 2026 total de entradas + 300,00",
    "transferência recebida exemplo",
    "200,00",
    "100,00",
    "total de saídas - 150,00",
    "compra exemplo",
    "150,00",
    "tem alguma dúvida? Fale com a central de atendimento.",
  ],
  [
    ...HEADER,
    "05 dez 2026 total de saídas - 140,00",
    "mercado exemplo - 100,00",
    "padaria exemplo",
    "40,00",
  ],
];

export const SECTIONED_STATEMENT_ROWS = [
  { purchaseDate: "2026-12-03", description: "transferência recebida exemplo", amountCents: 20000 },
  { purchaseDate: "2026-12-03", description: "Lançamento sem descrição no extrato", amountCents: 10000 },
  { purchaseDate: "2026-12-03", description: "compra exemplo", amountCents: -15000 },
  { purchaseDate: "2026-12-05", description: "mercado exemplo", amountCents: -10000 },
  { purchaseDate: "2026-12-05", description: "padaria exemplo", amountCents: -4000 },
];

export function withLine(pages: readonly (readonly string[])[], from: string, to: string): string[][] {
  return pages.map((page) => page.map((line) => (line === from ? to : line)));
}
