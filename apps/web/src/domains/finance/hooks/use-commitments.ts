import { useCallback, useEffect, useState } from "react";
import { createApiClient } from "@/infra/api-client";
import { API_URL } from "@/shared/config/app.config";
import type { RemoteState } from "@/shared/types";
import type { CommitmentsBody, ModalHorizon } from "@/domains/finance/types/finance-api.types";

export function useCommitments(competenceMonth: string, horizon: ModalHorizon, token: string | null, enabled: boolean) {
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState<RemoteState<CommitmentsBody>>({ status: "loading" });

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    void fetchCommitments(competenceMonth, horizon, token).then((next) => {
      if (active) setState(next);
    });
    return () => {
      active = false;
    };
  }, [competenceMonth, horizon, token, enabled, revision]);

  const reload = useCallback(() => setRevision((current) => current + 1), []);

  return { state, reload };
}

export async function fetchCommitments(
  competenceMonth: string,
  horizon: ModalHorizon,
  token: string | null,
  client = createApiClient(API_URL),
): Promise<RemoteState<CommitmentsBody>> {
  if (token === null) return { status: "unauthenticated" };
  try {
    const response = await client.commitments.$get(
      { query: { competence_month: competenceMonth, horizon } },
      { headers: { Authorization: `Bearer ${token}` } },
    );
    if (!response.ok) return { status: "error", message: "Não foi possível carregar os compromissos." };
    return { status: "ready", data: (await response.json()) as CommitmentsBody };
  } catch {
    return { status: "error", message: "Não foi possível carregar os compromissos." };
  }
}
