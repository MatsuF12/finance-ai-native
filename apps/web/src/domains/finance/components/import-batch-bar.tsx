import { useState } from "react";
import { createApiClient } from "@/infra/api-client";
import { API_URL } from "@/shared/config/app.config";
import { Button } from "@/shared/ui/button";
import { cn } from "@/shared/utils/cn.util";
import { discardImport } from "@/domains/finance/hooks/use-import-decisions";
import type { QueuedImport } from "@/domains/finance/hooks/use-import-session";

export interface BatchFailure {
  importId: string;
  message: string;
}

export type BatchOutcome = { ok: true } | { ok: false; message: string; failures: BatchFailure[] };

export interface DiscardBatchOutcome {
  discardedIds: string[];
  failures: BatchFailure[];
}

interface BatchExtractionBody {
  error: "extraction-failed";
  results: { id: string; status: string; message: string | null }[];
}

const CONFIRM_FAILURE = "Não foi possível confirmar a importação.";
const READ_FAILURE = "Não foi possível ler este arquivo.";
const CANCEL_SELECTOR = 'button[aria-label="Cancelar lote de importação"]';

interface ImportBatchBarProps {
  queue: QueuedImport[];
  token: string | null;
  onConfirmed: (outcome: BatchOutcome) => void;
  onDiscarded: (outcome: DiscardBatchOutcome) => void;
}

export function ImportBatchBar({ queue, token, onConfirmed, onDiscarded }: ImportBatchBarProps) {
  const [confirming, setConfirming] = useState(false);
  const [failures, setFailures] = useState<BatchFailure[]>([]);
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);
  const [discarding, setDiscarding] = useState(false);
  const [discardFailures, setDiscardFailures] = useState<BatchFailure[]>([]);

  if (queue.length === 0) return null;

  async function handleConfirm() {
    setConfirming(true);
    const outcome = await confirmImportBatch(
      queue.map((item) => item.importId),
      token,
    );
    setConfirming(false);
    setFailures(outcome.ok ? [] : outcome.failures);
    onConfirmed(outcome);
  }

  function closeDiscard() {
    setConfirmingDiscard(false);
    // The cancel button is remounted on the next render; focus it once it exists.
    setTimeout(() => document.querySelector<HTMLButtonElement>(CANCEL_SELECTOR)?.focus());
  }

  async function handleDiscard() {
    setDiscarding(true);
    const outcome = await discardImportBatch(
      queue.map((item) => item.importId),
      token,
    );
    setDiscarding(false);
    setDiscardFailures(outcome.failures);
    if (outcome.failures.length > 0) closeDiscard();
    if (outcome.discardedIds.length > 0) onDiscarded(outcome);
  }

  return (
    <section
      aria-label="Lote para processar"
      className={cn(
        "charcoal-surface sticky bottom-24 z-20 flex flex-col gap-4 rounded-tile p-5 text-on-charcoal shadow-lift",
        "md:bottom-4",
      )}
    >
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-semibold">{queue.length} arquivo(s) prontos para processar</h2>
        <p className="text-sm text-on-charcoal-muted">Nada será salvo antes da sua revisão.</p>
      </div>
      <ul className="flex flex-col gap-2 text-sm">
        {queue.map((item) => (
          <li key={item.importId} className="flex min-w-0 justify-between gap-3">
            <span className="truncate">{item.fileName}</span>
            <span className="shrink-0 text-on-charcoal-muted">{item.accountName}</span>
          </li>
        ))}
      </ul>
      {confirmingDiscard ? (
        <div
          role="group"
          aria-label="Confirmar descarte do lote"
          onKeyDown={(event) => {
            if (event.key === "Escape" && !discarding) closeDiscard();
          }}
          className="flex flex-wrap items-center gap-2"
        >
          <p className="basis-full text-sm text-on-charcoal-muted">Descartar este lote? Nada será salvo.</p>
          <Button type="button" loading={discarding} onClick={() => void handleDiscard()}>
            Descartar lote
          </Button>
          <Button type="button" variant="secondary" autoFocus disabled={discarding} onClick={closeDiscard}>
            Voltar
          </Button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" disabled={confirming} onClick={() => void handleConfirm()}>
            Confirmar e processar lote
          </Button>
          <Button
            type="button"
            variant="secondary"
            disabled={confirming}
            aria-label="Cancelar lote de importação"
            onClick={() => setConfirmingDiscard(true)}
          >
            Cancelar
          </Button>
        </div>
      )}
      {discardFailures.length === 0 ? null : (
        <ul role="alert" className="flex flex-col gap-2 text-sm">
          {discardFailures.map((failure) => (
            <li key={failure.importId}>
              <span className="font-medium">{fileNameOf(queue, failure.importId)}</span>: {failure.message}
            </li>
          ))}
        </ul>
      )}
      {failures.length === 0 ? null : (
        <ul role="alert" className="flex flex-col gap-2 text-sm">
          {failures.map((failure) => (
            <li key={failure.importId}>
              <span className="font-medium">{fileNameOf(queue, failure.importId)}</span>: {failure.message}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export async function confirmImportBatch(
  importIds: string[],
  token: string | null,
  client = createApiClient(API_URL),
): Promise<BatchOutcome> {
  if (token === null) return failedOutcome("Entre para confirmar a importação.");
  try {
    const response = await client.imports.batch.confirm.$post(
      { json: { import_ids: importIds } },
      { headers: { Authorization: `Bearer ${token}` } },
    );
    if (response.status === 422) return extractionFailure((await response.json()) as BatchExtractionBody);
    if (!response.ok) return failedOutcome(CONFIRM_FAILURE);
    return { ok: true };
  } catch {
    return failedOutcome(CONFIRM_FAILURE);
  }
}

export async function discardImportBatch(
  importIds: string[],
  token: string | null,
  discard = (importId: string) => discardImport(importId, token),
): Promise<DiscardBatchOutcome> {
  const results = await Promise.all(
    importIds.map(async (importId) => ({ importId, outcome: await discard(importId) })),
  );
  return {
    discardedIds: results.filter((result) => result.outcome.ok).map((result) => result.importId),
    failures: results.flatMap((result) =>
      result.outcome.ok ? [] : [{ importId: result.importId, message: result.outcome.message }],
    ),
  };
}

function extractionFailure(body: BatchExtractionBody): BatchOutcome {
  const failures = body.results
    .filter((result) => result.status === "failed")
    .map((result) => ({ importId: result.id, message: result.message ?? READ_FAILURE }));
  return {
    ok: false,
    message: `${failures.length} arquivo(s) não puderam ser processados.`,
    failures,
  };
}

function failedOutcome(message: string): BatchOutcome {
  return { ok: false, message, failures: [] };
}

function fileNameOf(queue: QueuedImport[], importId: string): string {
  return queue.find((item) => item.importId === importId)?.fileName ?? "Arquivo";
}
