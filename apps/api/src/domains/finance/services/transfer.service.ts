import type { Result } from "@/shared/types";
import type { AccountRepository } from "@/domains/finance/ports/account-repository.port";
import type { TransferRepository } from "@/domains/finance/ports/transfer-repository.port";
import type { RunInTransaction, TransactionalRepositories } from "@/domains/finance/ports/unit-of-work.port";
import type { ProjectionService } from "@/domains/finance/services/projection.service";
import type { TransferLegInput } from "@/domains/finance/types/transaction.types";
import type { NewTransfer, Transfer, TransferType } from "@/domains/finance/types/transfer.types";
import { firstOfMonth } from "@/domains/finance/utils/date.util";
import { planPairs } from "@/domains/finance/utils/transfer-pairing.util";

export interface TransferService {
  register(userId: string, input: NewTransfer): Promise<Result<Transfer, "account-not-found">>;
  list(userId: string): Promise<Transfer[]>;
  classify(userId: string, id: string, type: TransferType): Promise<Result<Transfer, "transfer-not-found">>;
  // Pairs pending legs of different accounts. Returns how many pairs it formed.
  runFallback(userId: string): Promise<number>;
}

interface TransferServiceDeps {
  transfersFor: (userId: string) => TransferRepository;
  accountsFor: (userId: string) => AccountRepository;
  runInTransaction: RunInTransaction;
  projection: ProjectionService;
}

// A leg moves the real balance of its own account when it is posted. Pairing moves nothing (FS-43).
export function createTransferService({
  transfersFor,
  accountsFor,
  runInTransaction,
  projection,
}: TransferServiceDeps): TransferService {
  return {
    async register(userId, input) {
      if ((await accountsFor(userId).findById(input.accountId)) === null) {
        return { ok: false, error: "account-not-found" };
      }

      // The leg, its transfer row and the balance move stand or fall together.
      const transfer = await runInTransaction(async (repositories) => {
        const leg = await repositories.transactionsFor(userId).insert(buildTransferLeg(input));
        return recordTransferLeg(repositories, userId, {
          id: leg.id,
          accountId: input.accountId,
          amountCents: input.amountCents,
          purchaseDate: input.purchaseDate,
        });
      });
      await projection.refresh(userId, input.accountId);
      return { ok: true, value: transfer };
    },
    list: (userId) => transfersFor(userId).list(),
    async classify(userId, id, type) {
      const transfer = await transfersFor(userId).classify(id, type);
      if (transfer === null) return { ok: false, error: "transfer-not-found" };
      return { ok: true, value: transfer };
    },
    runFallback(userId) {
      return runInTransaction(async (repositories) => {
        const transfers = repositories.transfersFor(userId);
        const plans = planPairs(await transfers.listOpenLegs());
        let pairs = 0;
        for (const plan of plans) {
          // A plan whose rows were classified since the list was read is skipped, not failed.
          if (await transfers.pair(plan.outflowTransferId, plan.inflowTransferId)) pairs += 1;
        }
        return pairs;
      });
    },
  };
}

export function buildTransferLeg(leg: PostedLegDraft): TransferLegInput {
  return {
    type: "transfer",
    description: leg.description,
    merchant: TRANSFER_MERCHANT,
    amountCents: leg.amountCents,
    purchaseDate: leg.purchaseDate,
    competenceMonth: firstOfMonth(leg.purchaseDate),
    statementPeriod: null,
    cardId: null,
    accountId: leg.accountId,
    category: null,
    tags: [],
  };
}

// Writes the transfer row for a leg already inserted as a transaction, and moves its account (FS-43).
// Runs inside the caller's transaction, so the row and the balance commit together.
export async function recordTransferLeg(
  repositories: TransactionalRepositories,
  userId: string,
  leg: PostedLeg,
): Promise<Transfer> {
  const isOutflow = leg.amountCents < 0;
  const row = await repositories.transfersFor(userId).insert({
    outflowTransactionId: isOutflow ? leg.id : null,
    inflowTransactionId: isOutflow ? null : leg.id,
    amountCents: Math.abs(leg.amountCents),
  });
  await repositories.accountsFor(userId).adjustActualBalance(leg.accountId, leg.amountCents, leg.purchaseDate);
  return row;
}

export interface PostedLeg {
  id: string;
  accountId: string;
  amountCents: number;
  purchaseDate: string;
}

export interface PostedLegDraft {
  accountId: string;
  description: string;
  amountCents: number;
  purchaseDate: string;
}

const TRANSFER_MERCHANT = "Transferência";
