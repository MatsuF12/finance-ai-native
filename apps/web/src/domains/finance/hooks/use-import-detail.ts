import { useCallback, useEffect, useState } from "react";
import { createApiClient } from "@/infra/api-client";
import { API_URL } from "@/shared/config/app.config";
import type { RemoteState } from "@/shared/types";
import type { ImportBody } from "@/domains/finance/types/finance-api.types";
import { bearer, readRemote } from "@/domains/finance/utils/remote-read.util";

export function useImportDetail(importId: string, token: string | null) {
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState<RemoteState<ImportBody>>({ status: "loading" });

  useEffect(() => {
    let active = true;
    void fetchImportDetail(importId, token).then((next) => {
      if (active) setState(next);
    });
    return () => {
      active = false;
    };
  }, [importId, token, revision]);

  const reload = useCallback(() => setRevision((current) => current + 1), []);

  return { state, reload };
}

export async function fetchImportDetail(
  importId: string,
  token: string | null,
  client = createApiClient(API_URL),
): Promise<RemoteState<ImportBody>> {
  return readRemote<ImportBody>(token, "Não foi possível carregar a importação.", (accessToken) =>
    client.imports[":id"].$get({ param: { id: importId } }, { headers: bearer(accessToken) }),
  );
}
