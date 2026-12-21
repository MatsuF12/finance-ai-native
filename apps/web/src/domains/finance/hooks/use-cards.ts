import { useCallback, useEffect, useState } from "react";
import { createApiClient } from "@/infra/api-client";
import { API_URL } from "@/shared/config/app.config";
import type { RemoteState } from "@/shared/types";
import type { CardItem } from "@/domains/finance/types/finance-api.types";

export function useCards(token: string | null) {
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState<RemoteState<CardItem[]>>({ status: "loading" });

  useEffect(() => {
    let active = true;
    void fetchCards(token).then((next) => {
      if (active) setState(next);
    });
    return () => {
      active = false;
    };
  }, [token, revision]);

  const reload = useCallback(() => setRevision((current) => current + 1), []);

  return { state, reload };
}

export async function fetchCards(
  token: string | null,
  client = createApiClient(API_URL),
): Promise<RemoteState<CardItem[]>> {
  if (token === null) return { status: "unauthenticated" };
  try {
    const response = await client.cards.$get({}, { headers: { Authorization: `Bearer ${token}` } });
    if (!response.ok) return { status: "error", message: "Não foi possível carregar os cartões." };
    return { status: "ready", data: (await response.json()) as CardItem[] };
  } catch {
    return { status: "error", message: "Não foi possível carregar os cartões." };
  }
}
