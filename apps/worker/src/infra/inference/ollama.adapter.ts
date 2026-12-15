import { z } from "zod";
import type { ChatMessage, InferenceProvider, InferenceResponse, InferRequest, ToolSpec } from "@/domains/ai";

interface OllamaMessage {
  role: "user" | "assistant" | "tool";
  content?: string;
  tool_calls?: { function: { name: string; arguments: Record<string, unknown> } }[];
  tool_name?: string;
}

export class OllamaProvider implements InferenceProvider {
  private readonly baseUrl: string;
  private readonly model: string;

  constructor(baseUrl: string, model: string) {
    this.baseUrl = baseUrl;
    this.model = model;
  }

  async generate(request: InferRequest): Promise<InferenceResponse> {
    const response = await fetch(new URL(CHAT_PATH, this.baseUrl), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        model: this.model,
        messages: request.messages.map(toOllamaMessage),
        tools: request.tools?.map(toOllamaTool),
        stream: false,
      }),
    });
    if (!response.ok)
      throw Object.assign(new Error(`Ollama returned HTTP ${response.status}`), { status: response.status });
    const message = ollamaOutputSchema.parse(await response.json()).message;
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
}

function toOllamaMessage(message: ChatMessage): OllamaMessage {
  if (message.role === "user") return message;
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

const CHAT_PATH = "/api/chat";

const ollamaOutputSchema = z.object({
  message: z.union([
    z.object({
      tool_calls: z
        .array(z.object({ function: z.object({ name: z.string(), arguments: z.record(z.string(), z.unknown()) }) }))
        .min(1),
    }),
    z.object({ content: z.string() }),
  ]),
});
