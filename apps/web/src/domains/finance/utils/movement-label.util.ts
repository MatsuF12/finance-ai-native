import type { AccountMovementItem } from "@/domains/finance/types/finance-api.types";

export function transferLabelOf(movement: AccountMovementItem): string | null {
  const transfer = movement.transfer;
  if (transfer === null) return null;
  if (transfer.counterpart_account_name === null) return "Transferência aguardando o par";
  const direction = movement.amount.startsWith("-") ? "para" : "de";
  return `Transferência ${direction} ${transfer.counterpart_account_name}`;
}

export function classificationLabelOf(movement: AccountMovementItem): string | null {
  const transfer = movement.transfer;
  if (transfer === null) return null;
  const kind = transfer.type === null ? "Não classificada" : TYPE_LABELS[transfer.type];
  return `${kind}, ${ORIGIN_LABELS[transfer.classification_origin]}`;
}

const TYPE_LABELS = { internal: "interna", external: "externa" } as const;
const ORIGIN_LABELS = {
  inferred: "pareada automaticamente",
  manual: "classificada por você",
  pending: "a classificar",
} as const;
