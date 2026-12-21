import { z, type ZodType } from "zod";
import type { ToolSpec } from "@/domains/ai/ports/inference.port";
import type { AssistantContext, ToolContext, ToolDefinition, ToolResult } from "@/domains/ai/tools/tool.types";

const TOOL_NAME_PATTERN = /^[a-z][a-z0-9_]*$/;

export interface ToolRegistry {
  register<TInput>(definition: ToolDefinition<TInput>): void;
  get(name: string): ToolDefinition<unknown> | undefined;
  list(): ToolDefinition<unknown>[];
  listForContext(context: AssistantContext): ToolDefinition<unknown>[];
  run(name: string, rawInput: unknown, ctx: ToolContext, context: AssistantContext): Promise<ToolResult>;
}

export function createToolRegistry(): ToolRegistry {
  const tools = new Map<string, ToolDefinition<unknown>>();
  return {
    register(definition) {
      if (!TOOL_NAME_PATTERN.test(definition.name)) throw new Error(`invalid tool name: ${definition.name}`);
      if (tools.has(definition.name)) throw new Error(`duplicate tool name: ${definition.name}`);
      if (!isStrictSchema(definition.inputSchema)) throw new Error(`tool input must be strict: ${definition.name}`);
      tools.set(definition.name, definition);
    },
    get(name) {
      return tools.get(name);
    },
    list() {
      return [...tools.values()];
    },
    listForContext(context) {
      return [...tools.values()].filter((tool) => tool.contexts.includes(context));
    },
    // Não checa allowlist: o chamador deve passar por enforceAllowlist antes.
    async run(name, rawInput, ctx, context) {
      const tool = tools.get(name);
      if (tool === undefined) return { ok: false, error: { code: "unknown-tool", message: "unknown tool" } };
      if (!tool.contexts.includes(context)) {
        return { ok: false, error: { code: "tool-not-allowed", message: "tool not allowed in this context" } };
      }
      const parsed = tool.inputSchema.safeParse(rawInput);
      if (!parsed.success) return { ok: false, error: { code: "invalid-arguments", message: "invalid arguments" } };
      return tool.execute(parsed.data, ctx);
    },
  };
}

function isStrictSchema(schema: ZodType): boolean {
  return (z.toJSONSchema(schema, { io: "input" }) as { additionalProperties?: unknown }).additionalProperties === false;
}

export function toModelToolSpecs(definitions: readonly ToolDefinition<unknown>[]): ToolSpec[] {
  return definitions.map((definition) => {
    const parameters: Record<string, unknown> = { ...z.toJSONSchema(definition.inputSchema, { io: "input" }) };
    delete parameters.$schema;
    return { name: definition.name, description: definition.description, parameters };
  });
}
