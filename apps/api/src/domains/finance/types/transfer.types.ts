import { z } from "zod";
import { centsField } from "@/domains/finance/types/field.types";

// direction "out" is the debit that leaves the account; "in" is the credit that enters it.
export const createTransferBodySchema = z
  .object({
    account_id: z.uuid(),
    direction: z.enum(["out", "in"]),
    description: z.string().trim().min(1),
    amount: centsField(),
    purchase_date: z.iso.date(),
  })
  .superRefine((body, ctx) => {
    if (body.amount <= 0) {
      ctx.addIssue({ code: "custom", path: ["amount"], message: "amount must be positive: direction sets the sign" });
    }
  })
  .transform((body) => ({
    accountId: body.account_id,
    direction: body.direction,
    description: body.description,
    amountCents: body.direction === "out" ? -body.amount : body.amount,
    purchaseDate: body.purchase_date,
  }));

export const transferIdParamSchema = z.object({ id: z.uuid() });

export const classifyTransferBodySchema = z.object({ type: z.enum(["internal", "external"]) });

export const transferRowSchema = z
  .object({
    id: z.uuid(),
    outflow_transaction_id: z.uuid().nullable(),
    inflow_transaction_id: z.uuid().nullable(),
    type: z.enum(["internal", "external"]).nullable(),
    status: z.enum(["pending", "matched", "confirmed"]),
    classification_origin: z.enum(["inferred", "manual", "pending"]),
    amount: centsField(),
  })
  .transform((row) => ({
    id: row.id,
    outflowTransactionId: row.outflow_transaction_id,
    inflowTransactionId: row.inflow_transaction_id,
    type: row.type,
    status: row.status,
    classificationOrigin: row.classification_origin,
    amountCents: row.amount,
  }));

// One leg that still waits for its pair. Amounts are signed: an outflow is negative.
export const openLegRowSchema = z
  .object({
    transfer_id: z.uuid(),
    side: z.enum(["outflow", "inflow"]),
    account_id: z.uuid(),
    purchase_date: z.string(),
    amount: centsField(),
  })
  .transform((row) => ({
    transferId: row.transfer_id,
    side: row.side,
    accountId: row.account_id,
    purchaseDate: row.purchase_date,
    amountCents: row.amount,
  }));

export type NewTransfer = z.output<typeof createTransferBodySchema>;
export type Transfer = z.output<typeof transferRowSchema>;
export type OpenLeg = z.output<typeof openLegRowSchema>;
export type TransferType = NonNullable<Transfer["type"]>;
