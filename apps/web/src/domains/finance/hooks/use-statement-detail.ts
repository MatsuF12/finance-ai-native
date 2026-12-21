import { useEffect, useState } from "react";
import { createApiClient } from "@/infra/api-client";
import { API_URL } from "@/shared/config/app.config";
import type { RemoteState } from "@/shared/types";
import { bearer, readRemote } from "@/domains/finance/utils/remote-read.util";
import type { CardStatementDetail } from "@/domains/finance/types/finance-api.types";

export function useStatementDetail(cardId: string, periodStart: string, token: string | null) {
  const [state, setState] = useState<RemoteState<CardStatementDetail>>({ status: "loading" });

  useEffect(() => {
    let active = true;
    void fetchStatementDetail(cardId, periodStart, token).then((next) => {
      if (active) setState(next);
    });
    return () => {
      active = false;
    };
  }, [cardId, periodStart, token]);

  return state;
}

export async function fetchStatementDetail(
  cardId: string,
  periodStart: string,
  token: string | null,
  client = createApiClient(API_URL),
): Promise<RemoteState<CardStatementDetail>> {
  return readRemote<CardStatementDetail>(token, "Não foi possível carregar as compras da fatura.", (accessToken) =>
    client.cards[":id"].statements[":periodStart"].$get(
      { param: { id: cardId, periodStart } },
      { headers: bearer(accessToken) },
    ),
  );
}
