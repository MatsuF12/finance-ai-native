import { useCallback, useEffect, useState } from "react";
import { createApiClient } from "@/infra/api-client";
import { API_URL } from "@/shared/config/app.config";
import type { RemoteState } from "@/shared/types";
import type { BudgetOverviewBody } from "@/domains/finance/types/finance-api.types";
import { bearer } from "@/domains/finance/utils/remote-read.util";
import { budgetPageState, startBudgetLoad, type BudgetSnapshot } from "@/domains/finance/utils/budget-page-state.util";

export function useBudgetPage(
  competenceMonth: string,
  token: string | null,
): { state: RemoteState<BudgetOverviewBody>; reload: () => void } {
  const [revision, setRevision] = useState(0);
  const [snapshot, setSnapshot] = useState<BudgetSnapshot<BudgetOverviewBody> | null>(null);

  useEffect(
    () => startBudgetLoad({ competenceMonth, token, revision }, fetchBudgetOverview, setSnapshot),
    [competenceMonth, token, revision],
  );

  const reload = useCallback(() => setRevision((current) => current + 1), []);
  const state = budgetPageState(snapshot, { competenceMonth, token, revision });

  return { state, reload };
}

export async function fetchBudgetOverview(
  competenceMonth: string,
  token: string | null,
  client = createApiClient(API_URL),
): Promise<RemoteState<BudgetOverviewBody>> {
  if (token === null) return { status: "unauthenticated" };
  try {
    const response = await client.budget.overview.$get(
      { query: { competence_month: competenceMonth } },
      { headers: bearer(token) },
    );
    if (!response.ok) return { status: "error", message: "Não foi possível carregar o orçamento." };
    return { status: "ready", data: await response.json() };
  } catch {
    return { status: "error", message: "Não foi possível carregar o orçamento." };
  }
}
