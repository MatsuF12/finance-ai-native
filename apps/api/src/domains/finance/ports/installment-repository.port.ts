import type { Installment, NewInstallmentPlan } from "@/domains/finance/types/installment.types";
import type { CommitmentWindow } from "@/domains/finance/utils/installment-plan.util";

export interface InstallmentDraft {
  number: number;
  amountCents: number;
  plannedDate: string;
}

export interface InstallmentRepository {
  insertPlan(plan: NewInstallmentPlan, drafts: InstallmentDraft[]): Promise<Installment[]>;
  listCommitments(window: CommitmentWindow): Promise<Installment[]>;
  findById(id: string): Promise<Installment | null>;
  // Returns null when the installment is not planned (already paid, or not the user's).
  settle(id: string, settlementTransactionId: string, actualDate: string): Promise<Installment | null>;
}
