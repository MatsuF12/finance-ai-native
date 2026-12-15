import type { ChatMessage, InferenceFailure, InferencePort, InferenceReply, ToolSpec } from "@/domains/ai";
import type { Result } from "@/shared/types";

export interface InferenceCall {
  messages: ChatMessage[];
  tools: ToolSpec[] | undefined;
}

export interface FakeInference extends InferencePort {
  // The user prompt of every call, in order. Its length is the number of inference calls.
  readonly prompts: string[];
  // Everything the model received on each call, including tool results sent back to it.
  readonly calls: InferenceCall[];
}

// Answers the queued outcomes in order, then answers with a fixed summary.
export function createFakeInference(outcomes: Result<InferenceReply, InferenceFailure>[] = []): FakeInference {
  const queued = [...outcomes];
  const prompts: string[] = [];
  const calls: InferenceCall[] = [];
  return {
    prompts,
    calls,
    async generate(messages, tools) {
      calls.push({ messages, tools });
      prompts.push(promptOf(messages));
      return queued.shift() ?? { ok: true, value: { kind: "text", text: "Resumo do modelo." } };
    },
  };
}

function promptOf(messages: ChatMessage[]): string {
  const first = messages[0];
  return first?.role === "user" ? first.content : "";
}
