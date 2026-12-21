import { AssistantThinking } from "@/domains/finance/components/assistant-thinking";
import { ExtractionConfirmCard } from "@/domains/finance/components/extraction-confirm-card";
import type { AssistantMessage, AssistantMessageState } from "@/domains/finance/types/assistant-thread.types";
import { renderAssistantMarkdown } from "@/domains/finance/utils/assistant-markdown.util";
import { Button } from "@/shared/ui/button";
import { Chip } from "@/shared/ui/chip";
import { cn } from "@/shared/utils/cn.util";

type ChipTone = "warning" | "success" | "neutral" | "danger";

const STATE_CHIPS: Partial<Record<AssistantMessageState, { label: string; tone: ChipTone }>> = {
  awaiting: { label: "Precisa da sua confirmação", tone: "warning" },
  saved: { label: "Salvo", tone: "success" },
  dismissed: { label: "Cancelado", tone: "neutral" },
  error: { label: "Falhou", tone: "danger" },
};

interface AssistantMessageBubbleProps {
  message: AssistantMessage;
  disabled: boolean;
  onConfirm: (message: AssistantMessage) => void;
  onDismiss: (message: AssistantMessage) => void;
  onRetry: (message: AssistantMessage) => void;
}

export function AssistantMessageBubble({
  message,
  disabled,
  onConfirm,
  onDismiss,
  onRetry,
}: AssistantMessageBubbleProps) {
  const isUser = message.role === "user";
  const chip = STATE_CHIPS[message.state];
  return (
    <article
      className={cn("flex max-w-[88%] flex-col gap-2", isUser ? "items-end self-end" : "items-start self-start")}
    >
      <div
        className={cn(
          "flex flex-col gap-1 rounded-2xl px-4 py-3 text-sm",
          isUser && "bg-black/5",
          !isUser && message.state !== "error" && "bg-surface-raised shadow-soft",
          message.state === "error" && "bg-danger-soft text-danger",
        )}
      >
        {message.attachment === null ? null : (
          <p className="text-xs font-medium text-muted">PDF: {message.attachment}</p>
        )}
        {message.text === "" && !isUser && (message.state === "thinking" || message.state === "tool") ? (
          <AssistantThinking stage={message.state} />
        ) : null}
        {message.text === "" ? null : isUser ? (
          <p className="whitespace-pre-line">{message.text}</p>
        ) : (
          <div role={message.state === "error" ? "alert" : undefined} className="flex flex-col gap-2">
            {renderAssistantMarkdown(message.text)}
          </div>
        )}
      </div>
      <div className="flex items-center gap-2">
        <time className="text-xs text-muted">{message.time}</time>
        {chip === undefined ? null : <Chip label={chip.label} tone={chip.tone} />}
      </div>
      {message.state === "awaiting" && message.importId !== null ? (
        <ExtractionConfirmCard
          importId={message.importId}
          disabled={disabled}
          onConfirm={() => onConfirm(message)}
          onDismiss={() => onDismiss(message)}
        />
      ) : null}
      {message.retry === null ? null : (
        <Button variant="secondary" disabled={disabled} onClick={() => onRetry(message)} className="px-4 py-2">
          Tentar novamente
        </Button>
      )}
      {message.notice === null ? null : <p className="text-xs text-muted">{message.notice}</p>}
    </article>
  );
}
