import type { ExtractError } from "@/shared/types";

export const EXTRACTION_FAILURE_MESSAGES: Record<ExtractError, string> = {
  "unreadable-pdf": "Não foi possível ler este PDF. Verifique se o arquivo não está corrompido e envie de novo.",
  "no-text-layer": "Este PDF não tem texto selecionável. Envie a fatura digital, não uma foto ou digitalização.",
  "no-transactions": "Não encontramos lançamentos neste PDF. Confira se é o extrato ou a fatura certa.",
  "invalid-statement-line": "Uma linha do extrato tem data ou valor inválido. Nada foi salvo.",
  "conferencia-divergente":
    "A conferência do extrato não fechou: os lançamentos não batem com os totais do PDF. Nada foi salvo.",
  "sinal-indeterminado":
    "Não foi possível saber se os lançamentos são entradas ou saídas: o PDF não traz sinal (+ ou -) nas linhas nem cabeçalho de seção. Nada foi salvo.",
};

const CONFERENCIA_FATURA_MESSAGE =
  "A conferência da fatura não fechou: os lançamentos não batem com os totais do PDF. Nada foi salvo.";

// Mesmo código de erro para extrato e fatura; só o texto muda.
export function extractionFailureMessage(error: ExtractError, isInvoice: boolean): string {
  if (isInvoice && error === "conferencia-divergente") return CONFERENCIA_FATURA_MESSAGE;
  return EXTRACTION_FAILURE_MESSAGES[error];
}
