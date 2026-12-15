import { useEffect, useState } from "react";
import { createApiClient } from "@/infra/api-client";
import { API_URL } from "@/shared/config/app.config";
import type { RemoteState } from "@/shared/types";
import type { SummaryItem } from "@/domains/finance/types/finance-api.types";

// In-app list only (FS-22): the summaries are read here, never sent anywhere else.
export function useSummaries(token: string | null): RemoteState<SummaryItem[]> {
  const [state, setState] = useState<RemoteState<SummaryItem[]>>({ status: "loading" });

  useEffect(() => {
    let active = true;
    void fetchSummaries(token).then((next) => {
      if (active) setState(next);
    });
    return () => {
      active = false;
    };
  }, [token]);

  return state;
}

// Without a session the API is not called at all.
export async function fetchSummaries(
  token: string | null,
  client = createApiClient(API_URL),
): Promise<RemoteState<SummaryItem[]>> {
  if (token === null) return { status: "unauthenticated" };
  try {
    const response = await client.summaries.$get({}, { headers: { Authorization: `Bearer ${token}` } });
    if (!response.ok) return { status: "error", message: "Não foi possível carregar os resumos." };
    return { status: "ready", data: (await response.json()) as SummaryItem[] };
  } catch {
    return { status: "error", message: "Não foi possível carregar os resumos." };
  }
}
