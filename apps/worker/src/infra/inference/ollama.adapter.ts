import { z } from "zod";
import type {
  ChatMessage,
  GenerateOptions,
  InferenceProvider,
  InferenceResponse,
  InferRequest,
  ToolSpec,
} from "@/domains/ai";

interface OllamaMessage {
  role: "system" | "user" | "assistant" | "tool";
  content?: string;
  tool_calls?: { function: { name: string; arguments: Record<string, unknown> } }[];
  tool_name?: string;
}

export interface OllamaCallPerf {
  outcome: "ok" | "timeout" | "http_error" | "error";
  call_ms: number;
  http_status?: number;
  total_ms?: number;
  load_ms?: number;
  prompt_eval_ms?: number;
  inference_ms?: number;
}

export type OllamaCallObserver = (call: OllamaCallPerf) => void;

interface OllamaReply {
  output: InferenceResponse;
  timing: unknown;
}

export class OllamaProvider implements InferenceProvider {
  private readonly baseUrl: string;
  private readonly model: string;
  private readonly onCall?: OllamaCallObserver;

  constructor(baseUrl: string, model: string, onCall?: OllamaCallObserver) {
    this.baseUrl = baseUrl;
    this.model = model;
    this.onCall = onCall;
  }

  async generate(request: InferRequest, options: GenerateOptions = {}): Promise<InferenceResponse> {
    const started = performance.now();
    const perf: OllamaCallPerf = { outcome: "error", call_ms: 0 };
    try {
      const response = await fetch(new URL(CHAT_PATH, this.baseUrl), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          model: this.model,
          messages: request.messages.map(toOllamaMessage),
          tools: request.tools?.map(toOllamaTool),
          stream: options.onDelta !== undefined,
          options: { num_ctx: CONTEXT_TOKENS, temperature: TEMPERATURE },
        }),
        signal: options.signal,
      });
      if (!response.ok) {
        perf.outcome = "http_error";
        perf.http_status = response.status;
        throw Object.assign(new Error(`Ollama returned HTTP ${response.status}`), { status: response.status });
      }
      const reply =
        options.onDelta === undefined ? replyOf(await response.json()) : await readStream(response, options.onDelta);
      perf.outcome = "ok";
      Object.assign(perf, ollamaTiming(reply.timing));
      return reply.output;
    } catch (error) {
      if (isTimeout(error)) perf.outcome = "timeout";
      throw error;
    } finally {
      perf.call_ms = Math.round(performance.now() - started);
      this.onCall?.(perf);
    }
  }
}

function replyOf(body: unknown): OllamaReply {
  return { output: outputOf(ollamaOutputSchema.parse(body).message), timing: body };
}

async function readStream(response: Response, onDelta: (text: string) => void): Promise<OllamaReply> {
  if (response.body === null) throw new Error("Ollama returned no stream");
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  let content = "";
  let toolCalls: OllamaToolCall[] = [];
  let timing: unknown = {};
  const handle = (line: string) => {
    if (line.trim() === "") return;
    const raw: unknown = JSON.parse(line);
    const chunk = ollamaStreamChunkSchema.parse(raw);
    if (chunk.message?.content) {
      content += chunk.message.content;
      onDelta(chunk.message.content);
    }
    if (chunk.message?.tool_calls) toolCalls = [...toolCalls, ...chunk.message.tool_calls];
    if (chunk.done) timing = raw;
  };
  for (let part = await reader.read(); !part.done; part = await reader.read()) {
    buffer += part.value;
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    lines.forEach(handle);
  }
  handle(buffer);
  const message = toolCalls.length > 0 ? { tool_calls: toolCalls } : { content };
  return { output: outputOf(message), timing };
}

function outputOf(message: OllamaOutputMessage): InferenceResponse {
  if ("tool_calls" in message) {
    const toolCalls = message.tool_calls.map((call, index) => ({
      id: `call_${index}`,
      name: call.function.name,
      arguments: JSON.stringify(call.function.arguments),
    }));
    return { toolCalls };
  }
  return { text: message.content };
}

function toOllamaMessage(message: ChatMessage): OllamaMessage {
  if (message.role === "user" || message.role === "system") return message;
  if (message.role === "tool") return { role: "tool", tool_name: message.name, content: message.content };
  return {
    role: "assistant",
    content: "",
    tool_calls: message.toolCalls.map((call) => ({
      function: { name: call.name, arguments: JSON.parse(call.arguments) as Record<string, unknown> },
    })),
  };
}

function toOllamaTool(tool: ToolSpec) {
  return {
    type: "function",
    function: { name: tool.name, description: tool.description, parameters: tool.parameters },
  };
}

function isTimeout(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  return "name" in error && (error.name === "TimeoutError" || error.name === "AbortError");
}

function ollamaTiming(body: unknown): Partial<OllamaCallPerf> {
  const timing = ollamaTimingSchema.safeParse(body);
  if (!timing.success) return {};
  return {
    total_ms: nsToMs(timing.data.total_duration),
    load_ms: nsToMs(timing.data.load_duration),
    prompt_eval_ms: nsToMs(timing.data.prompt_eval_duration),
    inference_ms: nsToMs(timing.data.eval_duration),
  };
}

function nsToMs(ns: number | undefined): number | undefined {
  return ns === undefined ? undefined : Math.round(ns / NS_PER_MS);
}

const CHAT_PATH = "/api/chat";
const CONTEXT_TOKENS = 32_768;
const TEMPERATURE = 0;
const NS_PER_MS = 1_000_000;

const ollamaToolCallSchema = z.object({
  function: z.object({ name: z.string(), arguments: z.record(z.string(), z.unknown()) }),
});

type OllamaToolCall = z.infer<typeof ollamaToolCallSchema>;

type OllamaOutputMessage = { tool_calls: OllamaToolCall[] } | { content: string };

const ollamaOutputSchema = z.object({
  message: z.union([z.object({ tool_calls: z.array(ollamaToolCallSchema).min(1) }), z.object({ content: z.string() })]),
});

const ollamaStreamChunkSchema = z.object({
  message: z
    .object({ content: z.string().optional(), tool_calls: z.array(ollamaToolCallSchema).optional() })
    .optional(),
  done: z.boolean().optional(),
});

const ollamaTimingSchema = z.object({
  total_duration: z.number().optional(),
  load_duration: z.number().optional(),
  prompt_eval_duration: z.number().optional(),
  eval_duration: z.number().optional(),
});
