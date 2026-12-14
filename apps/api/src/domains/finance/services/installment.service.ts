import type { Result } from "@/shared/types";
import type { CardRepository } from "@/domains/finance/ports/card-repository.port";
import type { InstallmentDraft, InstallmentRepository } from "@/domains/finance/ports/installment-repository.port";
import type { CommitmentsHorizon, Installment, NewInstallmentPlan } from "@/domains/finance/types/installment.types";
import { addMonths } from "@/domains/finance/utils/date.util";
import { commitmentWindow, splitInstallmentCents } from "@/domains/finance/utils/installment-plan.util";

export interface InstallmentService {
  createPlan(userId: string, input: NewInstallmentPlan): Promise<Result<Installment[], "card-not-found">>;
  listCommitments(userId: string, competenceMonth: string, horizon: CommitmentsHorizon): Promise<Installment[]>;
}

interface InstallmentServiceDeps {
  installmentsFor: (userId: string) => InstallmentRepository;
  cardsFor: (userId: string) => CardRepository;
}

// Status is stored, not derived from dates: a planned row becomes orphan only when a PDF line has no match (FS-39).
export function createInstallmentService({ installmentsFor, cardsFor }: InstallmentServiceDeps): InstallmentService {
  return {
    async createPlan(userId, input) {
      if (input.cardId !== null && (await cardsFor(userId).findById(input.cardId)) === null) {
        return { ok: false, error: "card-not-found" };
      }
      return { ok: true, value: await installmentsFor(userId).insertPlan(input, buildDrafts(input)) };
    },
    listCommitments: async (userId, competenceMonth, horizon) =>
      installmentsFor(userId).listCommitments(commitmentWindow(competenceMonth, horizon)),
  };
}

// One planned row per installment, one month apart. The amount split keeps the sum equal to the total.
function buildDrafts(input: NewInstallmentPlan): InstallmentDraft[] {
  const amounts = splitInstallmentCents(input.totalCents, input.installmentCount);
  return amounts.map((amountCents, index) => ({
    number: index + 1,
    amountCents,
    plannedDate: addMonths(input.firstPlannedDate, index),
  }));
}
