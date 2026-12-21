import type { OpenLeg, Transfer, TransferType } from "@/domains/finance/types/transfer.types";

export interface NewTransferRow {
  outflowTransactionId: string | null;
  inflowTransactionId: string | null;
  amountCents: number;
}

export interface TransferRepository {
  insert(input: NewTransferRow): Promise<Transfer>;
  list(): Promise<Transfer[]>;
  listOpenLegs(): Promise<OpenLeg[]>;
  pair(outflowTransferId: string, inflowTransferId: string): Promise<boolean>;
  classify(id: string, type: TransferType): Promise<Transfer | null>;
}
