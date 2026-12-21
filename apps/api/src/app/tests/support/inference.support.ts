import type { ChatMessage, InferenceFailure, InferencePort, InferenceReply, ToolSpec } from "@/domains/ai";
import type { Result } from "@/shared/types";

export interface InferenceCall {
  messages: ChatMessage[];
  tools: ToolSpec[] | undefined;
}

export interface FakeInference extends InferencePort {
  readonly prompts: string[];
  readonly calls: InferenceCall[];
}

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
  const user = messages.find((message) => message.role === "user");
  return user?.role === "user" ? user.content : "";
}
