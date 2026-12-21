import type { ExtractError } from "@/shared/types";

export const EXTRACTION_FAILURE_MESSAGES: Record<ExtractError, string> = {
  "unreadable-pdf": "Não foi possível ler este PDF. Verifique se o arquivo não está corrompido e envie de novo.",
  "no-text-layer": "Este PDF não tem texto selecionável. Envie a fatura digital, não uma foto ou digitalização.",
  "no-transactions": "Não encontramos lançamentos neste PDF. Confira se é o extrato ou a fatura certa.",
  "invalid-statement-line": "Uma linha do extrato tem data ou valor inválido. Nada foi salvo.",
};
