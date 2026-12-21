import type { AssistantContext } from "@/domains/ai/tools/tool.types";

export interface ConversationState {
  mode: AssistantContext;
  pendingAction: null | { tool: string };
}
