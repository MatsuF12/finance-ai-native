import { useCallback, useEffect, useState } from "react";
import { createApiClient } from "@/infra/api-client";
import { API_URL } from "@/shared/config/app.config";
import type { RemoteState } from "@/shared/types";
import type { DashboardBody } from "@/domains/finance/types/finance-api.types";

export function useDashboard(competenceMonth: string, token: string | null) {
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState<RemoteState<DashboardBody>>({ status: "loading" });

  useEffect(() => {
    let active = true;
    void fetchDashboard(competenceMonth, token).then((next) => {
      if (active) setState(next);
    });
    return () => {
      active = false;
    };
  }, [competenceMonth, token, revision]);

  const reload = useCallback(() => setRevision((current) => current + 1), []);

  return { state, reload };
}

export async function fetchDashboard(
  competenceMonth: string,
  token: string | null,
  client = createApiClient(API_URL),
): Promise<RemoteState<DashboardBody>> {
  if (token === null) return { status: "unauthenticated" };
  try {
    const response = await client.dashboard.$get(
      { query: { competence_month: competenceMonth } },
      { headers: { Authorization: `Bearer ${token}` } },
    );
    if (!response.ok) return { status: "error", message: "Não foi possível carregar o painel." };
    return { status: "ready", data: (await response.json()) as DashboardBody };
  } catch {
    return { status: "error", message: "Não foi possível carregar o painel." };
  }
}
