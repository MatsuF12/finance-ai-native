import { useCallback, useEffect, useState } from "react";
import { createApiClient } from "@/infra/api-client";
import { API_URL } from "@/shared/config/app.config";
import type { RemoteState } from "@/shared/types";
import { bearer, readRemote } from "@/domains/finance/utils/remote-read.util";
import type { AccountDetail, AccountMovementsBody, AccountProjection } from "@/domains/finance/types/finance-api.types";

interface AccountDetailData {
  account: RemoteState<AccountDetail>;
  movements: RemoteState<AccountMovementsBody>;
  projection: RemoteState<AccountProjection>;
  reload: () => void;
}

export function useAccountDetail(accountId: string, competenceMonth: string, token: string | null): AccountDetailData {
  const [revision, setRevision] = useState(0);
  const [data, setData] = useState<Omit<AccountDetailData, "reload">>({
    account: { status: "loading" },
    movements: { status: "loading" },
    projection: { status: "loading" },
  });

  useEffect(() => {
    let active = true;
    void Promise.all([
      fetchAccountDetail(accountId, token),
      fetchAccountMovements(accountId, competenceMonth, token),
      fetchAccountProjection(accountId, token),
    ]).then(([account, movements, projection]) => {
      if (active) setData({ account, movements, projection });
    });
    return () => {
      active = false;
    };
  }, [accountId, competenceMonth, token, revision]);

  const reload = useCallback(() => setRevision((current) => current + 1), []);

  return { ...data, reload };
}

export async function fetchAccountMovements(
  accountId: string,
  competenceMonth: string,
  token: string | null,
  client = createApiClient(API_URL),
): Promise<RemoteState<AccountMovementsBody>> {
  return readRemote<AccountMovementsBody>(token, "Não foi possível carregar os movimentos.", (accessToken) =>
    client.accounts[":id"].movements.$get(
      { param: { id: accountId }, query: { competence_month: competenceMonth } },
      { headers: bearer(accessToken) },
    ),
  );
}

export async function fetchAccountDetail(
  accountId: string,
  token: string | null,
  client = createApiClient(API_URL),
): Promise<RemoteState<AccountDetail>> {
  return readRemote<AccountDetail>(token, "Não foi possível carregar a conta.", (accessToken) =>
    client.accounts[":id"].$get({ param: { id: accountId } }, { headers: bearer(accessToken) }),
  );
}

export async function fetchAccountProjection(
  accountId: string,
  token: string | null,
  client = createApiClient(API_URL),
): Promise<RemoteState<AccountProjection>> {
  return readRemote<AccountProjection>(token, "Não foi possível calcular a projeção.", (accessToken) =>
    client.accounts[":id"].projection.$get({ param: { id: accountId } }, { headers: bearer(accessToken) }),
  );
}
