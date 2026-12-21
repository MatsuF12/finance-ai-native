import type { TransactionItem, TransferItem } from "@/domains/finance/types/finance-api.types";

export interface TransferEntry {
  transfer: TransferItem;
  leg: TransactionItem | null;
}

export type TransferTab = "pending" | "internal" | "external" | "all";

export interface TransferCounts {
  pending: number;
  internal: number;
  external: number;
}

export function filterTransferEntries(entries: TransferEntry[], tab: TransferTab): TransferEntry[] {
  switch (tab) {
    case "pending":
      return entries.filter((entry) => entry.transfer.status === "pending");
    case "internal":
      return entries.filter((entry) => entry.transfer.type === "internal");
    case "external":
      return entries.filter((entry) => entry.transfer.type === "external");
    case "all":
      return entries;
  }
}

export function countTransferEntries(entries: TransferEntry[]): TransferCounts {
  return {
    pending: filterTransferEntries(entries, "pending").length,
    internal: filterTransferEntries(entries, "internal").length,
    external: filterTransferEntries(entries, "external").length,
  };
}

export function originLabelOf(origin: TransferItem["classification_origin"]): string {
  switch (origin) {
    case "inferred":
      return "Inferida";
    case "manual":
      return "Manual";
    case "pending":
      return "Pendente";
  }
}
