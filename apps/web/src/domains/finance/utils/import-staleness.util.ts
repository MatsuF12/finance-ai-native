import type { ImportSummary } from "@/domains/finance/types/finance-api.types";

const STALE_AFTER_MS = 7 * 24 * 60 * 60 * 1000;

export function isStaleImport(item: Pick<ImportSummary, "status" | "created_at">, now: number): boolean {
  if (item.status === "failed") return true;
  return now - new Date(item.created_at).getTime() > STALE_AFTER_MS;
}

export function canRemoveImport(status: ImportSummary["status"]): boolean {
  return status !== "confirmed";
}
