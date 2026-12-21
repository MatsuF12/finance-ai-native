import type { Result } from "@/shared/types";
import type { CardRepository } from "@/domains/finance/ports/card-repository.port";
import type { ProjectionService } from "@/domains/finance/services/projection.service";
import type { InstallmentDraft, InstallmentRepository } from "@/domains/finance/ports/installment-repository.port";
import type {
  CommitmentsHorizon,
  Installment,
  InstallmentPlanGroup,
  NewInstallmentPlan,
} from "@/domains/finance/types/installment.types";
import { addMonths } from "@/domains/finance/utils/date.util";
import {
  commitmentWindow,
  groupInstallmentPlans,
  splitInstallmentCents,
} from "@/domains/finance/utils/installment-plan.util";

export interface InstallmentService {
  createPlan(userId: string, input: NewInstallmentPlan): Promise<Result<Installment[], CreatePlanError>>;
  listCommitments(
    userId: string,
    competenceMonth: string,
    horizon: CommitmentsHorizon,
    startDay: number,
  ): Promise<Installment[]>;
  uncoveredDueThrough(userId: string, throughDate: string): Promise<number>;
  listByCard(userId: string, cardId: string): Promise<Result<InstallmentPlanGroup[], "card-not-found">>;
}

interface InstallmentServiceDeps {
  installmentsFor: (userId: string) => InstallmentRepository;
  cardsFor: (userId: string) => CardRepository;
  projection: ProjectionService;
}

export type CreatePlanError = "card-not-found" | "idempotency-conflict";

export function createInstallmentService({
  installmentsFor,
  cardsFor,
  projection,
}: InstallmentServiceDeps): InstallmentService {
  return {
    async createPlan(userId, input) {
      const repository = installmentsFor(userId);
      const card = input.cardId === null ? null : await cardsFor(userId).findById(input.cardId);
      if (input.cardId !== null && card === null) return { ok: false, error: "card-not-found" };

      if (input.clientKey !== null) {
        const declared = await repository.findByClientKey(input.clientKey);
        if (declared.length > 0) return replayOf(declared, input);
      }
      const installments = await repository.insertPlan(input, buildDrafts(input));
      if (installments.length === 0) return replayOf(await repository.findByClientKey(input.clientKey ?? ""), input);

      if (card !== null && card.accountId !== null) await projection.refresh(userId, card.accountId);
      return { ok: true, value: installments };
    },
    listCommitments: async (userId, competenceMonth, horizon, startDay) =>
      installmentsFor(userId).listCommitments(commitmentWindow(competenceMonth, horizon, startDay)),
    uncoveredDueThrough: (userId, throughDate) => installmentsFor(userId).sumUncoveredDue(throughDate),
    async listByCard(userId, cardId) {
      if ((await cardsFor(userId).findById(cardId)) === null) return { ok: false, error: "card-not-found" };
      return { ok: true, value: groupInstallmentPlans(await installmentsFor(userId).listByCard(cardId)) };
    },
  };
}

function replayOf(rows: Installment[], input: NewInstallmentPlan): Result<Installment[], CreatePlanError> {
  const [first] = rows;
  const sameDeclaration =
    first !== undefined &&
    first.description === input.description &&
    first.count === input.installmentCount &&
    first.plannedDate === input.firstPlannedDate &&
    rows.reduce((total, row) => total + row.amountCents, 0) === input.totalCents;
  return sameDeclaration ? { ok: true, value: rows } : { ok: false, error: "idempotency-conflict" };
}

function buildDrafts(input: NewInstallmentPlan): InstallmentDraft[] {
  const amounts = splitInstallmentCents(input.totalCents, input.installmentCount);
  return amounts.map((amountCents, index) => ({
    number: index + 1,
    amountCents,
    plannedDate: addMonths(input.firstPlannedDate, index),
  }));
}
