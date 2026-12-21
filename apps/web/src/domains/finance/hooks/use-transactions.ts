import { useCallback, useEffect, useState } from "react";
import { createApiClient } from "@/infra/api-client";
import { API_URL } from "@/shared/config/app.config";
import type { RemoteState } from "@/shared/types";
import { bearer, readRemote } from "@/domains/finance/utils/remote-read.util";
import type { TransactionsBody } from "@/domains/finance/types/finance-api.types";

export function useTransactions(competenceMonth: string, token: string | null) {
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState<RemoteState<TransactionsBody>>({ status: "loading" });

  useEffect(() => {
    let active = true;
    void fetchTransactions(competenceMonth, token).then((next) => {
      if (active) setState(next);
    });
    return () => {
      active = false;
    };
  }, [competenceMonth, token, revision]);

  const reload = useCallback(() => setRevision((current) => current + 1), []);

  return { state, reload };
}

export async function fetchTransactions(
  competenceMonth: string,
  token: string | null,
  client = createApiClient(API_URL),
): Promise<RemoteState<TransactionsBody>> {
  return readRemote<TransactionsBody>(token, "Não foi possível carregar os lançamentos.", (accessToken) =>
    client.transactions.$get({ query: { competence_month: competenceMonth } }, { headers: bearer(accessToken) }),
  );
}
