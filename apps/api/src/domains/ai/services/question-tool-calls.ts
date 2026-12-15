import { z } from "zod";
import type { QuestionTools } from "@/domains/ai/ports/assistant-tools.port";
import type { ToolCall, ToolSpec } from "@/domains/ai/ports/inference.port";

interface QuestionTool {
  name: string;
  description: string;
  run(tools: QuestionTools): Promise<unknown>;
}

// Each call result goes back to the model as text. Anything the model names outside this list has no effect (FS-31).
export async function runQuestionToolCall(tools: QuestionTools, call: ToolCall): Promise<string> {
  const tool = QUESTION_TOOLS.find((item) => item.name === call.name);
  if (tool === undefined) return JSON.stringify({ error: "unknown-tool" });
  if (!NO_ARGUMENTS.safeParse(parseJson(call.arguments)).success) return JSON.stringify({ error: "invalid-arguments" });
  return JSON.stringify(await tool.run(tools));
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

const NO_ARGUMENTS = z.object({}).strict();

const QUESTION_TOOLS: QuestionTool[] = [
  {
    name: "readMonthSummary",
    description: "Gasto total do mês de competência e quanto ainda pode ser gasto.",
    run: (tools) => tools.readMonthSummary(),
  },
  {
    name: "readLastConfirmedWrite",
    description: "Resumo da última importação confirmada pelo usuário.",
    run: (tools) => tools.readLastConfirmedWrite(),
  },
];

export const QUESTION_TOOL_SPECS: ToolSpec[] = QUESTION_TOOLS.map(({ name, description }) => ({
  name,
  description,
  parameters: { type: "object", properties: {}, additionalProperties: false },
}));
