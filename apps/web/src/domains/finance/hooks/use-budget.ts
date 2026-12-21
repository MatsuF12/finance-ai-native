import { useEffect, useState } from "react";
import { createApiClient } from "@/infra/api-client";
import { API_URL } from "@/shared/config/app.config";
import type { RemoteState } from "@/shared/types";
import type { BudgetBody } from "@/domains/finance/types/finance-api.types";

export function useBudget(token: string | null): RemoteState<BudgetBody> {
  const [state, setState] = useState<RemoteState<BudgetBody>>({ status: "loading" });

  useEffect(() => {
    let active = true;
    void fetchBudget(token).then((next) => {
      if (active) setState(next);
    });
    return () => {
      active = false;
    };
  }, [token]);

  return state;
}

export async function fetchBudget(
  token: string | null,
  client = createApiClient(API_URL),
): Promise<RemoteState<BudgetBody>> {
  if (token === null) return { status: "unauthenticated" };
  try {
    const response = await client.budget.$get({}, { headers: { Authorization: `Bearer ${token}` } });
    if (!response.ok) return { status: "error", message: "Não foi possível carregar o orçamento." };
    return { status: "ready", data: (await response.json()) as BudgetBody };
  } catch {
    return { status: "error", message: "Não foi possível carregar o orçamento." };
  }
}
