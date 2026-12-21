import type { ConversationState } from "@/domains/ai/tools/allowlist/conversation-state.types";
import type { UserRole } from "@/domains/ai/tools/allowlist/user-role.types";
import type { ToolRegistry } from "@/domains/ai/tools/tool.registry";
import type { AssistantContext, ToolDefinition, ToolError } from "@/domains/ai/tools/tool.types";

export interface AllowlistRequest {
  context: AssistantContext;
  role: UserRole;
  state: ConversationState;
}

export type AllowlistResult = { ok: true; tool: ToolDefinition<unknown> } | { ok: false; error: ToolError };

function canWrite(request: AllowlistRequest): boolean {
  return (
    request.context === "conversation" && request.state.mode === "conversation" && request.state.pendingAction === null
  );
}

export function allowedTools(registry: ToolRegistry, request: AllowlistRequest): ToolDefinition<unknown>[] {
  if (request.role !== "owner") return [];
  return registry.listForContext(request.context).filter((tool) => tool.risk === "read" || canWrite(request));
}

export function enforceAllowlist(registry: ToolRegistry, request: AllowlistRequest, toolName: string): AllowlistResult {
  const tool = allowedTools(registry, request).find((candidate) => candidate.name === toolName);
  if (tool === undefined) {
    return { ok: false, error: { code: "tool-not-allowed", message: "tool not allowed in this context" } };
  }
  return { ok: true, tool };
}
