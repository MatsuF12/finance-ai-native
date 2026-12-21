import Link from "next/link";
import { useState } from "react";
import { Chip } from "@/shared/ui/chip";
import { Button } from "@/shared/ui/button";
import { confirmImportBatch } from "@/domains/finance/components/import-batch-bar";
import { ImportItemActions } from "@/domains/finance/components/import-item-actions";
import type { ImportStatus, ImportSummary } from "@/domains/finance/types/finance-api.types";
import { formatFileSize } from "@/domains/finance/utils/file-size.util";
import { importStatusLabel, isReviewable } from "@/domains/finance/utils/import-status.util";
import { isStaleImport } from "@/domains/finance/utils/import-staleness.util";
import type { RemoteState } from "@/shared/types";

interface ImportListProps {
  state: RemoteState<ImportSummary[]>;
  token: string | null;
  onConfirmed: () => void;
}

export function ImportList({ state, token, onConfirmed }: ImportListProps) {
  switch (state.status) {
    case "ready":
      return <ImportRows imports={state.data} token={token} onConfirmed={onConfirmed} />;
    case "loading":
      return <p className="text-sm text-muted">Carregando importações…</p>;
    case "unauthenticated":
      return <p className="text-sm text-muted">Entre para ver suas importações.</p>;
    case "error":
      return <p role="alert">{state.message}</p>;
  }
}

function ImportRows({
  imports,
  token,
  onConfirmed,
}: {
  imports: ImportSummary[];
  token: string | null;
  onConfirmed: () => void;
}) {
  if (imports.length === 0) return <p className="text-sm text-muted">Nenhuma importação ainda.</p>;
  return (
    <ul className="flex flex-col divide-y divide-black/5 rounded-card bg-surface-raised shadow-soft">
      {imports.map((item) => (
        <li key={item.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 flex-col">
            <span className="truncate text-sm font-medium">{item.original_filename ?? "Sem nome"}</span>
            <span className="text-xs text-muted">
              {formatFileSize(item.byte_size)} · {new Date(item.created_at).toLocaleDateString("pt-BR")}
            </span>
            {item.status === "failed" && item.failure_message ? (
              <span className="text-xs text-danger">{item.failure_message}</span>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Chip label={importStatusLabel(item.status)} tone={statusTone(item.status)} />
            {isReviewable(item.status) ? (
              <Link
                href={`/imports/${item.id}`}
                className="text-sm font-medium text-primary underline-offset-4 hover:underline"
              >
                Revisar
              </Link>
            ) : null}
            {item.status === "staged" ? (
              <StagedConfirmAction importId={item.id} token={token} onConfirmed={onConfirmed} />
            ) : null}
            {isStaleImport(item, Date.now()) ? (
              <ImportItemActions item={item} token={token} onChanged={onConfirmed} />
            ) : null}
          </div>
        </li>
      ))}
    </ul>
  );
}

function StagedConfirmAction({
  importId,
  token,
  onConfirmed,
}: {
  importId: string;
  token: string | null;
  onConfirmed: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function handleConfirm() {
    setConfirming(true);
    setMessage(null);
    const outcome = await confirmImportBatch([importId], token);
    setConfirming(false);
    if (outcome.ok) onConfirmed();
    else setMessage(outcome.failures[0]?.message ?? outcome.message);
  }

  return (
    <>
      <Button
        type="button"
        variant="secondary"
        loading={confirming}
        onClick={() => void handleConfirm()}
        className="shrink-0"
      >
        Confirmar lote
      </Button>
      {message === null ? null : (
        <p role="alert" className="basis-full text-sm text-danger">
          {message}
        </p>
      )}
    </>
  );
}

function statusTone(status: ImportStatus): "neutral" | "success" | "warning" | "danger" {
  switch (status) {
    case "confirmed":
      return "success";
    case "under_review":
    case "audit_pending":
    case "conflict":
      return "warning";
    case "failed":
      return "danger";
    case "processing":
    case "staged":
    case "discarded":
      return "neutral";
  }
}
