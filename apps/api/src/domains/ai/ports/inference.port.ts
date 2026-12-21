import type { Result } from "@/shared/types";

export type InferenceFailure = "quota-exhausted" | "unavailable" | "failed";

export interface ToolSpec {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

export interface ToolCall {
  id: string;
  name: string;
  arguments: string;
}

export type ChatMessage =
  | { role: "system"; content: string }
  | { role: "user"; content: string }
  | { role: "assistant"; toolCalls: ToolCall[] }
  | { role: "tool"; toolCallId: string; name: string; content: string };

export type InferenceReply = { kind: "text"; text: string } | { kind: "tool_calls"; toolCalls: ToolCall[] };

export interface InferencePort {
  generate(
    messages: ChatMessage[],
    tools?: ToolSpec[],
    signal?: AbortSignal,
    onDelta?: (text: string) => void,
  ): Promise<Result<InferenceReply, InferenceFailure>>;
}
