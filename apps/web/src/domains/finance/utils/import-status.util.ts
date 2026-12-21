import type { ImportStatus } from "@/domains/finance/types/finance-api.types";

export function importStatusLabel(status: ImportStatus): string {
  switch (status) {
    case "processing":
      return "Processando";
    case "staged":
      return "Aguardando confirmação do lote";
    case "audit_pending":
      return "Aguardando conclusão";
    case "under_review":
      return "Em revisão";
    case "conflict":
      return "Conflito de período";
    case "confirmed":
      return "Concluída";
    case "failed":
      return "Falhou";
    case "discarded":
      return "Descartada";
  }
}

export function isReviewable(status: ImportStatus): boolean {
  return status === "under_review" || status === "audit_pending";
}

export function isConflict(status: ImportStatus): boolean {
  return status === "conflict";
}

export function isDiscardable(status: ImportStatus): boolean {
  return status === "staged" || status === "audit_pending" || status === "under_review" || status === "conflict";
}
