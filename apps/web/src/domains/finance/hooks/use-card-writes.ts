import { createApiClient } from "@/infra/api-client";
import { API_URL } from "@/shared/config/app.config";
import { bearer } from "@/domains/finance/utils/remote-read.util";
import { sendWrite, type WriteOutcome } from "@/domains/finance/hooks/use-write-outcome";
import type { CardBody, CardPatchBody, InstallmentPlanBody } from "@/domains/finance/types/finance-api.types";

export async function createCard(
  body: CardBody,
  token: string | null,
  client = createApiClient(API_URL),
): Promise<WriteOutcome> {
  return sendWrite(token, "Não foi possível cadastrar o cartão.", (accessToken) =>
    client.cards.$post({ json: body }, { headers: bearer(accessToken) }),
  );
}

export async function updateCard(
  cardId: string,
  body: CardPatchBody,
  token: string | null,
  client = createApiClient(API_URL),
): Promise<WriteOutcome> {
  return sendWrite(token, "Não foi possível salvar o cartão.", (accessToken) =>
    client.cards[":id"].$patch({ param: { id: cardId }, json: body }, { headers: bearer(accessToken) }),
  );
}

export async function createInstallmentPlan(
  body: InstallmentPlanBody,
  token: string | null,
  client = createApiClient(API_URL),
): Promise<WriteOutcome> {
  return sendWrite(token, "Não foi possível registrar o parcelamento.", (accessToken) =>
    client.installments.$post({ json: body }, { headers: bearer(accessToken) }),
  );
}
