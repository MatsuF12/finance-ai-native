import { createApiClient } from "@/infra/api-client";
import { API_URL } from "@/shared/config/app.config";
import { bearer } from "@/domains/finance/utils/remote-read.util";
import type { ImportBody } from "@/domains/finance/types/finance-api.types";

export type ConflictResolution = "keep_existing" | "replace";

export type DecisionOutcome = { ok: true; item: ImportBody } | { ok: false; message: string };

export async function discardImport(
  importId: string,
  token: string | null,
  client = createApiClient(API_URL),
): Promise<DecisionOutcome> {
  return decide(token, "Não foi possível descartar a importação.", (accessToken) =>
    client.imports[":id"].discard.$post({ param: { id: importId } }, { headers: bearer(accessToken) }),
  );
}

export async function resolveImportConflict(
  importId: string,
  resolution: ConflictResolution,
  token: string | null,
  client = createApiClient(API_URL),
): Promise<DecisionOutcome> {
  return decide(token, "Não foi possível resolver o conflito.", (accessToken) =>
    client.imports[":id"].conflict.$post(
      { param: { id: importId }, json: { resolution } },
      { headers: bearer(accessToken) },
    ),
  );
}

export async function hideImport(
  importId: string,
  token: string | null,
  client = createApiClient(API_URL),
): Promise<DecisionOutcome> {
  return decide(token, "Não foi possível ocultar a importação.", (accessToken) =>
    client.imports[":id"].hide.$patch({ param: { id: importId } }, { headers: bearer(accessToken) }),
  );
}

export type RemoveOutcome = { ok: true } | { ok: false; message: string };

export async function removeImport(
  importId: string,
  token: string | null,
  client = createApiClient(API_URL),
): Promise<RemoveOutcome> {
  if (token === null) return { ok: false, message: "Entre para continuar." };
  try {
    const response = await client.imports[":id"].$delete({ param: { id: importId } }, { headers: bearer(token) });
    if (response.ok) return { ok: true };
    if (response.status === 409) {
      return { ok: false, message: "Importação confirmada não pode ser excluída. Oculte a importação." };
    }
    return { ok: false, message: "Não foi possível excluir a importação." };
  } catch {
    return { ok: false, message: "Não foi possível excluir a importação." };
  }
}

async function decide(
  token: string | null,
  failure: string,
  request: (accessToken: string) => Promise<Response>,
): Promise<DecisionOutcome> {
  if (token === null) return { ok: false, message: "Entre para continuar." };
  try {
    const response = await request(token);
    if (!response.ok) return { ok: false, message: failure };
    return { ok: true, item: (await response.json()) as ImportBody };
  } catch {
    return { ok: false, message: failure };
  }
}
