import { useCallback, useEffect, useState } from "react";
import { listAssistantConversations } from "@/domains/finance/hooks/use-assistant";
import type { AssistantConversationItem } from "@/domains/finance/types/assistant-thread.types";

export type ConversationsState =
  | { status: "loading" }
  | { status: "ready"; items: AssistantConversationItem[] }
  | { status: "error"; message: string };

export function useAssistantConversations(token: string | null) {
  const [state, setState] = useState<ConversationsState>({ status: "loading" });

  const reload = useCallback(async () => {
    const outcome = await listAssistantConversations(token);
    setState(outcome.ok ? { status: "ready", items: outcome.items } : { status: "error", message: outcome.message });
  }, [token]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { state, reload };
}
