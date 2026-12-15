import type { OpenLeg, Transfer, TransferType } from "@/domains/finance/types/transfer.types";

export interface NewTransferRow {
  outflowTransactionId: string | null;
  inflowTransactionId: string | null;
  amountCents: number;
}

export interface TransferRepository {
  insert(input: NewTransferRow): Promise<Transfer>;
  list(): Promise<Transfer[]>;
  // Legs of pending rows that are not classified by hand. Manual rows never enter pairing.
  listOpenLegs(): Promise<OpenLeg[]>;
  // Merges two pending rows into one matched pair. Returns false, and writes nothing, when either row is no longer
  // pending and unclassified (a manual marking got there first).
  pair(outflowTransferId: string, inflowTransferId: string): Promise<boolean>;
  classify(id: string, type: TransferType): Promise<Transfer | null>;
}
