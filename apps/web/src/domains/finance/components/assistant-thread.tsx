import { AssistantMessageBubble } from "@/domains/finance/components/assistant-message-bubble";
import type { AssistantMessage } from "@/domains/finance/types/assistant-thread.types";

const SUGGESTED_PROMPTS = [
  "Quanto gastei em alimentação este mês?",
  "Qual o meu saldo projetado?",
  "Quais compromissos vencem nos próximos 7 dias?",
] as const;

interface AssistantThreadProps {
  messages: AssistantMessage[];
  pending: boolean;
  onPick: (text: string) => void;
  onConfirm: (message: AssistantMessage) => void;
  onDismiss: (message: AssistantMessage) => void;
  onRetry: (message: AssistantMessage) => void;
}

export function AssistantThread({ messages, pending, onPick, onConfirm, onDismiss, onRetry }: AssistantThreadProps) {
  return (
    <div
      role="log"
      aria-label="Conversa"
      aria-live="polite"
      className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto pr-1"
    >
      {messages.length === 0 ? (
        <SuggestedPrompts onPick={onPick} />
      ) : (
        messages.map((message) => (
          <AssistantMessageBubble
            key={message.id}
            message={message}
            disabled={pending}
            onConfirm={onConfirm}
            onDismiss={onDismiss}
            onRetry={onRetry}
          />
        ))
      )}
      {pending ? (
        <p role="status" className="self-start rounded-full bg-black/5 px-3 py-1 text-xs text-muted">
          Pensando…
        </p>
      ) : null}
    </div>
  );
}

function SuggestedPrompts({ onPick }: { onPick: (text: string) => void }) {
  return (
    <section aria-label="Sugestões" className="flex flex-col gap-3">
      <p className="text-sm text-muted">Pergunte sobre seus gastos ou envie um extrato em PDF.</p>
      <ul className="flex flex-col items-start gap-2">
        {SUGGESTED_PROMPTS.map((prompt) => (
          <li key={prompt}>
            <button
              type="button"
              onClick={() => onPick(prompt)}
              className="rounded-full bg-white px-4 py-2 text-left text-sm shadow-soft hover:brightness-95"
            >
              {prompt}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
