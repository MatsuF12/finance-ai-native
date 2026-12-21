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
    async generate(messages, tools, _signal, onDelta) {
      calls.push({ messages, tools });
      prompts.push(promptOf(messages));
      const outcome = queued.shift() ?? { ok: true, value: { kind: "text", text: "Resumo do modelo." } };
      if (outcome.ok && outcome.value.kind === "text" && onDelta) {
        for (const piece of outcome.value.text.match(/[\s\S]{1,6}/g) ?? []) onDelta(piece);
      }
      return outcome;
    },
  };
}

// Espera o signal abortar: simula um modelo em geração que o cliente cancelou.
export function createHangingInference(): { port: FakeInference; started: Promise<void>; signals: AbortSignal[] } {
  const signals: AbortSignal[] = [];
  let markStarted: () => void = () => undefined;
  const started = new Promise<void>((resolve) => {
    markStarted = () => resolve();
  });
  const port: FakeInference = {
    prompts: [],
    calls: [],
    async generate(_messages, _tools, signal) {
      if (signal) signals.push(signal);
      markStarted();
      await new Promise<void>((resolve) => signal?.addEventListener("abort", () => resolve(), { once: true }));
      return { ok: false, error: "failed" };
    },
  };
  return { port, started, signals };
}

function promptOf(messages: ChatMessage[]): string {
  const user = messages.find((message) => message.role === "user");
  return user?.role === "user" ? user.content : "";
}
