import { createApiClient } from "@/infra/api-client";
import { API_URL } from "@/shared/config/app.config";
import type { ImportBatchItem, ImportBody } from "@/domains/finance/types/finance-api.types";

export type BatchOutcome = { ok: true; imports: ImportBody[]; failedCount: number } | { ok: false; message: string };

interface ImportBatchBarProps {
  importIds: string[];
  token: string | null;
  onConfirmed: (outcome: BatchOutcome) => void;
}

// One confirmation extracts and processes every uploaded file at once (FS-48). Nothing runs before it.
export function ImportBatchBar({ importIds, token, onConfirmed }: ImportBatchBarProps) {
  if (importIds.length === 0) return null;
  return (
    <div role="status">
      <p>{importIds.length} arquivo(s) aguardando confirmação. Nada é processado antes dela.</p>
      <button type="button" onClick={() => void confirmImportBatch(importIds, token).then(onConfirmed)}>
        Confirmar {importIds.length} arquivo(s)
      </button>
    </div>
  );
}

// Without a session the API is not called at all, the same rule as the other reads.
export async function confirmImportBatch(
  importIds: string[],
  token: string | null,
  client = createApiClient(API_URL),
): Promise<BatchOutcome> {
  if (token === null) return { ok: false, message: "Entre para confirmar a importação." };
  try {
    const response = await client.imports.batch.confirm.$post(
      { json: { import_ids: importIds } },
      { headers: { Authorization: `Bearer ${token}` } },
    );
    if (!response.ok) return { ok: false, message: "Não foi possível confirmar a importação." };
    const body = (await response.json()) as ImportBatchItem[];
    const readable = body.filter((item) => item.extraction_error === null);
    return { ok: true, imports: readable, failedCount: body.length - readable.length };
  } catch {
    return { ok: false, message: "Não foi possível confirmar a importação." };
  }
}
