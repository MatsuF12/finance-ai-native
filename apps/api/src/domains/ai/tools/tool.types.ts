import type { ZodType } from "zod";

export type AssistantContext = "question" | "statement" | "conversation";

export type ToolRisk = "read" | "write";

export interface ToolContext {
  userId: string;
  conversationId: string | null;
}

export interface ToolError {
  code: string;
  message: string;
}

export type ToolResult = { ok: true; value: unknown } | { ok: false; error: ToolError };

export interface PendingActionIntent {
  kind: "pending-action";
  tool: string;
  preview: Record<string, unknown>;
}

export type PendingActionResult = { ok: true; value: PendingActionIntent } | { ok: false; error: ToolError };

export type PendingActionOnly<TInput> = (input: TInput, ctx: ToolContext) => Promise<PendingActionResult>;

interface ToolDefinitionBase<TInput> {
  name: string;
  description: string;
  contexts: readonly AssistantContext[];
  inputSchema: ZodType<TInput>;
}

export interface ReadToolDefinition<TInput> extends ToolDefinitionBase<TInput> {
  risk: "read";
  execute(input: TInput, ctx: ToolContext): Promise<ToolResult>;
}

export interface WriteToolDefinition<TInput> extends ToolDefinitionBase<TInput> {
  risk: "write";
  execute(input: TInput, ctx: ToolContext): Promise<PendingActionResult>;
}

export type ToolDefinition<TInput> = ReadToolDefinition<TInput> | WriteToolDefinition<TInput>;
