import { useState } from "react";
import { discardImport } from "@/domains/finance/hooks/use-import-decisions";
import type { ImportBody } from "@/domains/finance/types/finance-api.types";
import { Button } from "@/shared/ui/button";

interface ImportDiscardButtonProps {
  importId: string;
  token: string | null;
  onDiscarded: (item: ImportBody) => void;
}

export function ImportDiscardButton({ importId, token, onDiscarded }: ImportDiscardButtonProps) {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function discard() {
    setPending(true);
    const outcome = await discardImport(importId, token);
    setPending(false);
    if (outcome.ok) onDiscarded(outcome.item);
    else setMessage(outcome.message);
  }

  return (
    <div className="flex flex-col gap-2">
      <Button variant="secondary" disabled={pending} onClick={() => void discard()} className="w-fit px-4 py-2">
        Descartar importação
      </Button>
      <p className="text-xs text-muted">Nada é salvo. O arquivo continua guardado.</p>
      {message === null ? null : (
        <p role="alert" className="text-sm text-warning">
          {message}
        </p>
      )}
    </div>
  );
}
