import { useCallback, useEffect, useState } from "react";
import { createApiClient } from "@/infra/api-client";
import { API_URL } from "@/shared/config/app.config";
import type { RemoteState } from "@/shared/types";
import type { AccountItem } from "@/domains/finance/types/finance-api.types";

// The list refetches when the institution filter changes or when reload is called after a create.
export function useAccounts(token: string | null, institutionFilter: string) {
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState<RemoteState<AccountItem[]>>({ status: "loading" });

  useEffect(() => {
    let active = true;
    void fetchAccounts(institutionFilter, token).then((next) => {
      if (active) setState(next);
    });
    return () => {
      active = false;
    };
  }, [institutionFilter, token, revision]);

  const reload = useCallback(() => setRevision((current) => current + 1), []);

  return { state, reload };
}

// A blank filter lists every account. Otherwise the API filters by institution (FS-49).
export async function fetchAccounts(
  institutionFilter: string,
  token: string | null,
  client = createApiClient(API_URL),
): Promise<RemoteState<AccountItem[]>> {
  if (token === null) return { status: "unauthenticated" };
  const institution = institutionFilter.trim();
  try {
    const response = await client.accounts.$get(
      { query: institution === "" ? {} : { institution } },
      { headers: { Authorization: `Bearer ${token}` } },
    );
    if (!response.ok) return { status: "error", message: "Não foi possível carregar as contas." };
    return { status: "ready", data: (await response.json()) as AccountItem[] };
  } catch {
    return { status: "error", message: "Não foi possível carregar as contas." };
  }
}
