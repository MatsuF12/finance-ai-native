import { useCallback, useEffect, useState } from "react";
import { createApiClient } from "@/infra/api-client";
import { API_URL } from "@/shared/config/app.config";
import type { RemoteState } from "@/shared/types";
import type { ImportSummary } from "@/domains/finance/types/finance-api.types";

// The list refetches when reload is called after an upload, a batch confirmation or a save.
export function useImports(token: string | null) {
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState<RemoteState<ImportSummary[]>>({ status: "loading" });

  useEffect(() => {
    let active = true;
    void fetchImports(token).then((next) => {
      if (active) setState(next);
    });
    return () => {
      active = false;
    };
  }, [token, revision]);

  const reload = useCallback(() => setRevision((current) => current + 1), []);

  return { state, reload };
}

export async function fetchImports(
  token: string | null,
  client = createApiClient(API_URL),
): Promise<RemoteState<ImportSummary[]>> {
  if (token === null) return { status: "unauthenticated" };
  try {
    const response = await client.imports.$get({}, { headers: { Authorization: `Bearer ${token}` } });
    if (!response.ok) return { status: "error", message: "Não foi possível carregar as importações." };
    return { status: "ready", data: (await response.json()) as ImportSummary[] };
  } catch {
    return { status: "error", message: "Não foi possível carregar as importações." };
  }
}
