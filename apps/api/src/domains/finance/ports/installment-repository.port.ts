import type { CardInstallmentRow, Installment, NewInstallmentPlan } from "@/domains/finance/types/installment.types";
import type { CommitmentWindow } from "@/domains/finance/utils/installment-plan.util";

export interface InstallmentDraft {
  number: number;
  amountCents: number;
  plannedDate: string;
}

export interface InstallmentRepository {
  insertPlan(plan: NewInstallmentPlan, drafts: InstallmentDraft[]): Promise<Installment[]>;
  findByClientKey(clientKey: string): Promise<Installment[]>;
  listCommitments(window: CommitmentWindow): Promise<Installment[]>;
  listByCard(cardId: string): Promise<CardInstallmentRow[]>;
  listPlannedByCard(cardId: string): Promise<Installment[]>;
  sumUncoveredDue(throughDate: string): Promise<number>;
  findById(id: string): Promise<Installment | null>;
  settle(id: string, settlementTransactionId: string, actualDate: string): Promise<Installment | null>;
}
