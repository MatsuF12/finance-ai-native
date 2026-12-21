import type { AssistantMessageState } from "@/domains/finance/types/assistant-thread.types";

const LABELS: Partial<Record<AssistantMessageState, string>> = {
  thinking: "Pensando…",
  tool: "Consultando seus dados…",
};

export function AssistantThinking({ stage }: { stage: AssistantMessageState }) {
  return (
    <p role="status" className="animate-thinking-shimmer text-sm font-medium">
      {LABELS[stage] ?? LABELS.thinking}
    </p>
  );
}
