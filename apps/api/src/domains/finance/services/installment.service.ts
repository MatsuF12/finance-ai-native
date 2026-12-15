import type { Result } from "@/shared/types";
import type { CardRepository } from "@/domains/finance/ports/card-repository.port";
import type { ProjectionService } from "@/domains/finance/services/projection.service";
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
  projection: ProjectionService;
}

// Status is stored, not derived from dates: a planned row becomes orphan only when a PDF line has no match (FS-39).
export function createInstallmentService({
  installmentsFor,
  cardsFor,
  projection,
}: InstallmentServiceDeps): InstallmentService {
  return {
    async createPlan(userId, input) {
      const card = input.cardId === null ? null : await cardsFor(userId).findById(input.cardId);
      if (input.cardId !== null && card === null) return { ok: false, error: "card-not-found" };

      const installments = await installmentsFor(userId).insertPlan(input, buildDrafts(input));
      // A new declaration changes the projected balance of the card's account (FS-42, FS-45).
      if (card !== null && card.accountId !== null) await projection.refresh(userId, card.accountId);
      return { ok: true, value: installments };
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
