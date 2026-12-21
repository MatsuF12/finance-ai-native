import { useState } from "react";
import { resolveImportConflict, type ConflictResolution } from "@/domains/finance/hooks/use-import-decisions";
import type { ImportBody } from "@/domains/finance/types/finance-api.types";
import { Button } from "@/shared/ui/button";

interface ImportConflictPanelProps {
  importId: string;
  token: string | null;
  onResolved: (item: ImportBody) => void;
}

export function ImportConflictPanel({ importId, token, onResolved }: ImportConflictPanelProps) {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function resolve(resolution: ConflictResolution) {
    setPending(true);
    const outcome = await resolveImportConflict(importId, resolution, token);
    setPending(false);
    if (outcome.ok) onResolved(outcome.item);
    else setMessage(outcome.message);
  }

  return (
    <section
      aria-labelledby="conflict-title"
      className="flex flex-col gap-4 rounded-card border-t-4 border-accent bg-surface-raised p-5 shadow-soft"
    >
      <h2 id="conflict-title" className="text-base font-semibold">
        Já existe um extrato deste período para este cartão.
      </h2>
      <p className="text-sm text-muted">Escolha qual manter. Nada é salvo até você concluir a revisão.</p>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          disabled={pending}
          onClick={() => void resolve("keep_existing")}
          className="px-4 py-2"
        >
          Manter o existente
        </Button>
        <Button disabled={pending} onClick={() => void resolve("replace")} className="px-4 py-2">
          Substituir após revisão
        </Button>
      </div>
      {message === null ? null : (
        <p role="alert" className="text-sm text-warning">
          {message}
        </p>
      )}
    </section>
  );
}
