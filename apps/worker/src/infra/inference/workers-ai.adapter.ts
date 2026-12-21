import { z } from "zod";
import {
  QuotaExhaustedError,
  type ChatMessage,
  type GenerateOptions,
  type InferenceProvider,
  type InferenceResponse,
  type InferRequest,
  type ToolCall,
  type ToolSpec,
} from "@/domains/ai";
import type { WorkersAiBinding, WorkersAiInput, WorkersAiMessage, WorkersAiTool } from "@/shared";

export class WorkersAiProvider implements InferenceProvider {
  private readonly ai: WorkersAiBinding;
  private readonly model: string;

  constructor(ai: WorkersAiBinding, model: string) {
    this.ai = ai;
    this.model = model;
  }

  async generate(request: InferRequest, options: GenerateOptions = {}): Promise<InferenceResponse> {
    if (options.onDelta !== undefined) return this.stream(request, options.onDelta, options.signal);
    const output = await this.run(toWorkersAiInput(request));
    const message = workersAiOutputSchema.parse(output).choices[0].message;
    if ("tool_calls" in message) return { toolCalls: message.tool_calls.map(toToolCall) };
    return { text: message.content };
  }

  private async stream(
    request: InferRequest,
    onDelta: (text: string) => void,
    signal: AbortSignal | undefined,
  ): Promise<InferenceResponse> {
    const body = await this.run({ ...toWorkersAiInput(request), stream: true });
    if (!(body instanceof ReadableStream)) throw new Error("Workers AI returned no stream");
    const reader = body.getReader();
    const cancel = () => void reader.cancel();
    signal?.addEventListener("abort", cancel, { once: true });
    if (signal?.aborted) cancel();
    try {
      const output = await readSse(reader, onDelta);
      if (signal?.aborted) throw new DOMException("client disconnected", "AbortError");
      return output;
    } finally {
      signal?.removeEventListener("abort", cancel);
    }
  }

  private async run(input: WorkersAiInput): Promise<unknown> {
    try {
      return await this.ai.run(this.model, input);
    } catch (error) {
      if (isQuotaError(error)) throw new QuotaExhaustedError("workers-ai");
      throw error;
    }
  }
}

async function readSse(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  onDelta: (text: string) => void,
): Promise<InferenceResponse> {
  const decoder = new TextDecoder();
  const calls = new Map<number, { id: string | undefined; name: string; arguments: string }>();
  let buffer = "";
  let text = "";
  const handle = (line: string) => {
    if (!line.startsWith("data:")) return;
    const payload = line.slice("data:".length).trim();
    if (payload === "" || payload === "[DONE]") return;
    const chunk = workersAiStreamChunkSchema.parse(JSON.parse(payload));
    for (const choice of chunk.choices) {
      const { content, tool_calls: partials = [] } = choice.delta;
      if (content) {
        text += content;
        onDelta(content);
      }
      for (const partial of partials) {
        const call = calls.get(partial.index) ?? { id: undefined, name: "", arguments: "" };
        calls.set(partial.index, call);
        call.id ??= partial.id;
        if (partial.function?.name) call.name = partial.function.name;
        call.arguments += partial.function?.arguments ?? "";
      }
    }
  };
  for (let part = await reader.read(); !part.done; part = await reader.read()) {
    buffer += decoder.decode(part.value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    lines.forEach(handle);
  }
  buffer += decoder.decode();
  handle(buffer);
  if (calls.size === 0) return { text };
  return {
    toolCalls: [...calls.entries()].map(([index, call]) => ({
      id: call.id ?? `call_${index}`,
      name: call.name,
      arguments: call.arguments,
    })),
  };
}

function toWorkersAiInput({ messages, tools }: InferRequest): WorkersAiInput {
  return { messages: messages.map(toWorkersAiMessage), tools: tools?.map(toWorkersAiTool), temperature: TEMPERATURE };
}

function toWorkersAiMessage(message: ChatMessage): WorkersAiMessage {
  if (message.role === "user" || message.role === "system") return message;
  if (message.role === "tool") {
    return { role: "tool", tool_call_id: message.toolCallId, name: message.name, content: message.content };
  }
  return {
    role: "assistant",
    content: "",
    tool_calls: message.toolCalls.map((call) => ({
      id: call.id,
      type: "function",
      function: { name: call.name, arguments: call.arguments },
    })),
  };
}

function toWorkersAiTool(tool: ToolSpec): WorkersAiTool {
  return {
    type: "function",
    function: { name: tool.name, description: tool.description, parameters: tool.parameters },
  };
}

function toToolCall(call: WorkersAiToolCall): ToolCall {
  return { id: call.id, name: call.function.name, arguments: call.function.arguments };
}

function isQuotaError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  return "code" in error && error.code === WORKERS_AI_QUOTA_CODE;
}

const WORKERS_AI_QUOTA_CODE = 3036;
const TEMPERATURE = 0;

const workersAiToolCallSchema = z.object({
  id: z.string(),
  type: z.literal("function"),
  function: z.object({ name: z.string(), arguments: z.string() }),
});

type WorkersAiToolCall = z.infer<typeof workersAiToolCallSchema>;

const workersAiMessageSchema = z.union([
  z.object({ tool_calls: z.array(workersAiToolCallSchema).min(1) }),
  z.object({ content: z.string() }),
]);

const workersAiOutputSchema = z.object({
  choices: z.tuple([z.object({ message: workersAiMessageSchema })], z.unknown()),
});

const workersAiStreamChunkSchema = z.object({
  choices: z.array(
    z.object({
      delta: z.object({
        content: z.string().nullish(),
        tool_calls: z
          .array(
            z.object({
              index: z.number(),
              id: z.string().optional(),
              function: z.object({ name: z.string().optional(), arguments: z.string().optional() }).optional(),
            }),
          )
          .optional(),
      }),
    }),
  ),
});
