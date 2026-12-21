import Link from "next/link";
import { Button } from "@/shared/ui/button";

interface ExtractionConfirmCardProps {
  importId: string;
  disabled: boolean;
  onConfirm: () => void;
  onDismiss: () => void;
}

export function ExtractionConfirmCard({ importId, disabled, onConfirm, onDismiss }: ExtractionConfirmCardProps) {
  return (
    <section
      aria-label="Confirmação da importação"
      className="flex w-full flex-col gap-3 rounded-card border-t-4 border-accent bg-surface-raised p-4 shadow-soft"
    >
      <div className="flex flex-wrap gap-2">
        <Button disabled={disabled} onClick={onConfirm} className="px-4 py-2">
          Confirmar e salvar
        </Button>
        <Button variant="secondary" disabled={disabled} onClick={onDismiss} className="px-4 py-2">
          Cancelar
        </Button>
      </div>
      <p className="text-xs text-muted">Nada foi salvo ainda.</p>
      <Link
        href={`/imports/${importId}`}
        className="w-fit text-sm font-medium text-primary underline-offset-4 hover:underline"
      >
        Ver todos na revisão
      </Link>
    </section>
  );
}
