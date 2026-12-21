import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { createToolRegistry, toModelToolSpecs } from "@/domains/ai/tools";
import type { ToolDefinition } from "@/domains/ai/tools";

const ctx = { userId: "user-a", conversationId: null };

const readMonth: ToolDefinition<{ month: string }> = {
  name: "read_month_summary",
  description: "Monthly spend summary.",
  risk: "read",
  contexts: ["question"],
  inputSchema: z.strictObject({ month: z.string() }),
  execute: async (input, toolCtx) => ({ ok: true, value: { month: input.month, userId: toolCtx.userId } }),
};

const readStatement: ToolDefinition<Record<string, never>> = {
  name: "read_statement_lines",
  description: "Lines of the staged statement.",
  risk: "read",
  contexts: ["statement"],
  inputSchema: z.strictObject({}),
  execute: async () => ({ ok: true, value: [] }),
};

const createCardExecute = vi.fn();
const createCard: ToolDefinition<{ name: string; closingDay: number }> = {
  name: "create_card",
  description: "Proposes a credit card creation.",
  risk: "write",
  contexts: ["statement"],
  inputSchema: z.strictObject({ name: z.string().min(1), closingDay: z.number().int().min(1).max(31) }),
  execute: async (input) => {
    createCardExecute();
    return { ok: true, value: { kind: "pending-action", tool: "create_card", preview: { name: input.name } } };
  },
};

describe("createToolRegistry", () => {
  it("registers and returns a tool by name", () => {
    const registry = createToolRegistry();
    registry.register(readMonth);

    expect(registry.get("read_month_summary")).toBe(readMonth);
    expect(registry.get("missing")).toBeUndefined();
    expect(registry.list()).toHaveLength(1);
  });

  it("rejects a duplicate name", () => {
    const registry = createToolRegistry();
    registry.register(readMonth);

    expect(() => registry.register(readMonth)).toThrow("duplicate tool name: read_month_summary");
  });

  it("rejects a name that is not snake_case", () => {
    const registry = createToolRegistry();

    expect(() => registry.register({ ...readMonth, name: "readMonthSummary" })).toThrow("invalid tool name");
  });

  it("lists only the tools allowed for the requested context", () => {
    const registry = createToolRegistry();
    registry.register(readMonth);
    registry.register(readStatement);
    registry.register(createCard);

    expect(registry.listForContext("question").map((tool) => tool.name)).toEqual(["read_month_summary"]);
    expect(registry.listForContext("statement").map((tool) => tool.name)).toEqual([
      "read_statement_lines",
      "create_card",
    ]);
  });

  it("refuses to run a tool outside its context", async () => {
    const registry = createToolRegistry();
    registry.register(readMonth);

    const result = await registry.run("read_month_summary", { month: "2026-12" }, ctx, "statement");

    expect(result).toEqual({
      ok: false,
      error: { code: "tool-not-allowed", message: "tool not allowed in this context" },
    });
  });

  it("rejects input that does not match the strict schema", async () => {
    const registry = createToolRegistry();
    registry.register(readMonth);

    const extra = await registry.run("read_month_summary", { month: "2026-12", userId: "user-b" }, ctx, "question");
    const unknownTool = await registry.run("nope", {}, ctx, "question");

    expect(extra).toEqual({ ok: false, error: { code: "invalid-arguments", message: "invalid arguments" } });
    expect(unknownTool).toEqual({ ok: false, error: { code: "unknown-tool", message: "unknown tool" } });
  });

  it("passes the authenticated context to the tool, not model input", async () => {
    const registry = createToolRegistry();
    registry.register(readMonth);

    const result = await registry.run("read_month_summary", { month: "2026-12" }, ctx, "question");

    expect(result).toEqual({ ok: true, value: { month: "2026-12", userId: "user-a" } });
  });
});

describe("toModelToolSpecs", () => {
  it("builds name, description and a strict JSON Schema", () => {
    const [spec] = toModelToolSpecs([readMonth]);

    expect(spec).toEqual({
      name: "read_month_summary",
      description: "Monthly spend summary.",
      parameters: {
        type: "object",
        properties: { month: { type: "string" } },
        required: ["month"],
        additionalProperties: false,
      },
    });
  });

  it("exposes no execute function and no tenant field to the model", () => {
    const specs = toModelToolSpecs([readMonth, createCard]);
    const serialized = JSON.stringify(specs);

    expect(specs.every((spec) => !("execute" in spec))).toBe(true);
    expect(serialized).not.toContain("userId");
    expect(serialized).not.toContain("conversationId");
  });
});

describe("write tools", () => {
  it("run returns a pending action only", async () => {
    const registry = createToolRegistry();
    registry.register(createCard);

    const result = await registry.run("create_card", { name: "Nubank", closingDay: 5 }, ctx, "statement");

    expect(result).toEqual({
      ok: true,
      value: { kind: "pending-action", tool: "create_card", preview: { name: "Nubank" } },
    });
    expect(createCardExecute).toHaveBeenCalledTimes(1);
  });

  it("refuses to register a tool whose input schema accepts extra fields", () => {
    const registry = createToolRegistry();

    expect(() =>
      registry.register({ ...readMonth, name: "loose_month", inputSchema: z.object({ month: z.string() }) }),
    ).toThrow("tool input must be strict: loose_month");
  });
});
