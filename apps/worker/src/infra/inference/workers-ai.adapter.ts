import { z } from "zod";
import {
  QuotaExhaustedError,
  type ChatMessage,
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

  async generate(request: InferRequest): Promise<InferenceResponse> {
    let output: unknown;
    try {
      output = await this.ai.run(this.model, toWorkersAiInput(request));
    } catch (error) {
      if (isQuotaError(error)) throw new QuotaExhaustedError("workers-ai");
      throw error;
    }
    const message = workersAiOutputSchema.parse(output).choices[0].message;
    if ("tool_calls" in message) return { toolCalls: message.tool_calls.map(toToolCall) };
    return { text: message.content };
  }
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
