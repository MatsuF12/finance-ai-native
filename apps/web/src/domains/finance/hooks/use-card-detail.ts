import { useCallback, useEffect, useState } from "react";
import { createApiClient } from "@/infra/api-client";
import { API_URL } from "@/shared/config/app.config";
import type { RemoteState } from "@/shared/types";
import { bearer, readRemote } from "@/domains/finance/utils/remote-read.util";
import type { CardDetail, CardStatement, InstallmentGroup } from "@/domains/finance/types/finance-api.types";

export interface CardDetailData {
  card: RemoteState<CardDetail>;
  statements: RemoteState<CardStatement[]>;
  installments: RemoteState<InstallmentGroup[]>;
  reload: () => void;
}

export function useCardDetail(cardId: string, token: string | null): CardDetailData {
  const [revision, setRevision] = useState(0);
  const [data, setData] = useState<Omit<CardDetailData, "reload">>({
    card: { status: "loading" },
    statements: { status: "loading" },
    installments: { status: "loading" },
  });

  useEffect(() => {
    let active = true;
    void Promise.all([
      fetchCardDetail(cardId, token),
      fetchCardStatements(cardId, token),
      fetchCardInstallments(cardId, token),
    ]).then(([card, statements, installments]) => {
      if (active) setData({ card, statements, installments });
    });
    return () => {
      active = false;
    };
  }, [cardId, token, revision]);

  const reload = useCallback(() => setRevision((current) => current + 1), []);

  return { ...data, reload };
}

export async function fetchCardDetail(
  cardId: string,
  token: string | null,
  client = createApiClient(API_URL),
): Promise<RemoteState<CardDetail>> {
  return readRemote<CardDetail>(token, "Não foi possível carregar o cartão.", (accessToken) =>
    client.cards[":id"].$get({ param: { id: cardId } }, { headers: bearer(accessToken) }),
  );
}

export async function fetchCardStatements(
  cardId: string,
  token: string | null,
  client = createApiClient(API_URL),
): Promise<RemoteState<CardStatement[]>> {
  return readRemote<CardStatement[]>(token, "Não foi possível carregar as faturas.", (accessToken) =>
    client.cards[":id"].statements.$get({ param: { id: cardId } }, { headers: bearer(accessToken) }),
  );
}

export async function fetchCardInstallments(
  cardId: string,
  token: string | null,
  client = createApiClient(API_URL),
): Promise<RemoteState<InstallmentGroup[]>> {
  return readRemote<InstallmentGroup[]>(token, "Não foi possível carregar os parcelamentos.", (accessToken) =>
    client.cards[":id"].installments.$get({ param: { id: cardId } }, { headers: bearer(accessToken) }),
  );
}
