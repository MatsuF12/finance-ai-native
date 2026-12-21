import { createApiClient } from "@/infra/api-client";
import { API_URL } from "@/shared/config/app.config";
import type { RemoteState } from "@/shared/types";
import { bearer, readRemote } from "@/domains/finance/utils/remote-read.util";
import type { ReserveMovementsBody } from "@/domains/finance/types/finance-api.types";

export async function fetchReserveMovements(
  token: string | null,
  client = createApiClient(API_URL),
): Promise<RemoteState<ReserveMovementsBody>> {
  return readRemote<ReserveMovementsBody>(token, "Não foi possível carregar a reserva.", (accessToken) =>
    client.budget.reserve.movements.$get({}, { headers: bearer(accessToken) }),
  );
}
