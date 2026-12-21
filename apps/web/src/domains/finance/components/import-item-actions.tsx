"use client";

import { useState } from "react";
import { hideImport, removeImport } from "@/domains/finance/hooks/use-import-decisions";
import type { ImportSummary } from "@/domains/finance/types/finance-api.types";
import { canRemoveImport } from "@/domains/finance/utils/import-staleness.util";
import { Button } from "@/shared/ui/button";

interface ImportItemActionsProps {
  item: Pick<ImportSummary, "id" | "status">;
  token: string | null;
  onChanged: () => void;
}

export function ImportItemActions({ item, token, onChanged }: ImportItemActionsProps) {
  const [pending, setPending] = useState<"hide" | "remove" | null>(null);
  const [confirmingRemoval, setConfirmingRemoval] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function hide() {
    setPending("hide");
    setMessage(null);
    const outcome = await hideImport(item.id, token);
    setPending(null);
    if (outcome.ok) onChanged();
    else setMessage(outcome.message);
  }

  async function remove() {
    setPending("remove");
    setMessage(null);
    const outcome = await removeImport(item.id, token);
    setPending(null);
    if (outcome.ok) onChanged();
    else setMessage(outcome.message);
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {confirmingRemoval ? (
        <>
          <p className="basis-full text-sm text-muted">
            Excluir esta importação? As linhas revisadas serão apagadas e a ação não pode ser desfeita.
          </p>
          <Button
            type="button"
            variant="secondary"
            loading={pending === "remove"}
            onClick={() => void remove()}
            className="shrink-0"
          >
            Confirmar exclusão
          </Button>
          <Button type="button" variant="secondary" onClick={() => setConfirmingRemoval(false)} className="shrink-0">
            Cancelar
          </Button>
        </>
      ) : (
        <>
          <Button
            type="button"
            variant="secondary"
            loading={pending === "hide"}
            onClick={() => void hide()}
            className="shrink-0"
          >
            Ocultar
          </Button>
          {canRemoveImport(item.status) ? (
            <Button type="button" variant="secondary" onClick={() => setConfirmingRemoval(true)} className="shrink-0">
              Excluir
            </Button>
          ) : null}
        </>
      )}
      {message === null ? null : (
        <p role="alert" className="basis-full text-sm text-danger">
          {message}
        </p>
      )}
    </div>
  );
}
