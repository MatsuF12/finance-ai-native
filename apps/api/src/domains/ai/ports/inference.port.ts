import type { Result } from "@/shared/types";

// quota-exhausted: the free allocation is spent, no retry. unavailable: timeout or 503, retried (FS-33).
// failed: anything else, including a worker that is not configured.
export type InferenceFailure = "quota-exhausted" | "unavailable" | "failed";

export interface ToolSpec {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

// arguments is the JSON text the model produced; the caller parses it with Zod (FS-19).
export interface ToolCall {
  id: string;
  name: string;
  arguments: string;
}

export type ChatMessage =
  | { role: "user"; content: string }
  | { role: "assistant"; toolCalls: ToolCall[] }
  | { role: "tool"; toolCallId: string; name: string; content: string };

export type InferenceReply = { kind: "text"; text: string } | { kind: "tool_calls"; toolCalls: ToolCall[] };

export interface InferencePort {
  generate(messages: ChatMessage[], tools?: ToolSpec[]): Promise<Result<InferenceReply, InferenceFailure>>;
}
