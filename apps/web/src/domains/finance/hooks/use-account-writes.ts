import { createApiClient } from "@/infra/api-client";
import { API_URL } from "@/shared/config/app.config";
import { bearer } from "@/domains/finance/utils/remote-read.util";
import { sendWrite, type WriteOutcome } from "@/domains/finance/hooks/use-write-outcome";
import type { AccountBody } from "@/domains/finance/types/finance-api.types";

export async function updateAccount(
  accountId: string,
  body: AccountBody,
  token: string | null,
  client = createApiClient(API_URL),
): Promise<WriteOutcome> {
  return sendWrite(token, "Não foi possível salvar a conta.", (accessToken) =>
    client.accounts[":id"].$patch({ param: { id: accountId }, json: body }, { headers: bearer(accessToken) }),
  );
}
