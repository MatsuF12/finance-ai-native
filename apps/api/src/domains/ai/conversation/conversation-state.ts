import type { AllowlistRequest } from "@/domains/ai/tools/allowlist";
import type { ConversationState } from "@/domains/ai/tools/allowlist/conversation-state.types";
import type { UserRole } from "@/domains/ai/tools/allowlist/user-role.types";

export function allowlistRequestFor(state: ConversationState, role: UserRole): AllowlistRequest {
  return { context: state.mode, role, state };
}
