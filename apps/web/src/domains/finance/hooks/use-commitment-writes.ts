import { createApiClient } from "@/infra/api-client";
import { API_URL } from "@/shared/config/app.config";
import { bearer } from "@/domains/finance/utils/remote-read.util";
import { sendWrite, type WriteOutcome } from "@/domains/finance/hooks/use-write-outcome";
import type { InstallmentPlanBody } from "@/domains/finance/types/finance-api.types";

export async function createRecurringCost(
  body: InstallmentPlanBody,
  token: string | null,
  client = createApiClient(API_URL),
): Promise<WriteOutcome> {
  return sendWrite(token, "Não foi possível cadastrar o custo recorrente.", (accessToken) =>
    client.installments.$post({ json: body }, { headers: bearer(accessToken) }),
  );
}
