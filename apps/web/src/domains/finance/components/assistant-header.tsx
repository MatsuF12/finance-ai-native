import { AiSparkIcon, CloseIcon } from "@/domains/finance/components/assistant-icons";
import type { AssistantMode } from "@/domains/finance/types/assistant-thread.types";
import { IconButton } from "@/shared/ui/icon-button";
import { cn } from "@/shared/utils/cn.util";

interface AssistantHeaderProps {
  variant: "page" | "panel";
  mode: AssistantMode;
  onClose?: () => void;
  onClear: () => void;
}

const MODE_LABELS: Record<AssistantMode, string> = {
  questions: "Perguntas",
  extraction: "Extração de PDF",
};

export function AssistantHeader({ variant, mode, onClose, onClear }: AssistantHeaderProps) {
  const Heading = variant === "page" ? "h1" : "h2";
  return (
    <header className="flex flex-col gap-2 border-b border-black/5 pb-3">
      <div className="flex items-center justify-between gap-2">
        <Heading
          className={cn(
            "inline-flex items-center gap-2",
            variant === "page" ? "page-title" : "font-headline text-lg font-semibold",
          )}
        >
          <AiSparkIcon />
          Assistente
        </Heading>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onClear}
            className="rounded-full px-3 py-1.5 text-xs font-semibold text-muted hover:text-ink"
          >
            Limpar conversa
          </button>
          {onClose === undefined ? null : (
            <IconButton label="Fechar assistente" onClick={onClose} icon={<CloseIcon />} className="lg:hidden" />
          )}
        </div>
      </div>
      <span
        aria-live="polite"
        className={cn(
          "self-start rounded-full px-3 py-1 text-xs font-semibold",
          mode === "extraction" ? "bg-accent/30 text-ink" : "bg-white text-ink shadow-soft",
        )}
      >
        {MODE_LABELS[mode]}
      </span>
    </header>
  );
}
