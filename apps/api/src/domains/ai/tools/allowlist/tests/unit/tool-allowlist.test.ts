import { describe, expect, it } from "vitest";
import { z } from "zod";
import { allowedTools, enforceAllowlist, type AllowlistRequest } from "@/domains/ai/tools/allowlist";
import type { UserRole } from "@/domains/ai/tools/allowlist/user-role.types";
import { createToolRegistry } from "@/domains/ai/tools";
import type { ToolDefinition } from "@/domains/ai/tools";

const readQuestion: ToolDefinition<{ month: string }> = {
  name: "read_month_summary",
  description: "Monthly spend summary.",
  risk: "read",
  contexts: ["question"],
  inputSchema: z.strictObject({ month: z.string() }),
  execute: async () => ({ ok: true, value: [] }),
};

const readAnyContext: ToolDefinition<Record<string, never>> = {
  name: "read_last_write",
  description: "Last confirmed write.",
  risk: "read",
  contexts: ["question", "statement", "conversation"],
  inputSchema: z.strictObject({}),
  execute: async () => ({ ok: true, value: [] }),
};

const writeConversation: ToolDefinition<{ name: string }> = {
  name: "create_card",
  description: "Proposes a credit card creation.",
  risk: "write",
  contexts: ["conversation"],
  inputSchema: z.strictObject({ name: z.string().min(1) }),
  execute: async (input) => ({
    ok: true,
    value: { kind: "pending-action", tool: "create_card", preview: { name: input.name } },
  }),
};

const writeStatement: ToolDefinition<{ name: string }> = {
  name: "create_card_from_statement",
  description: "Proposes a card from the statement.",
  risk: "write",
  contexts: ["statement", "conversation"],
  inputSchema: z.strictObject({ name: z.string().min(1) }),
  execute: async (input) => ({
    ok: true,
    value: { kind: "pending-action", tool: "create_card_from_statement", preview: { name: input.name } },
  }),
};

function buildRegistry() {
  const registry = createToolRegistry();
  registry.register(readQuestion);
  registry.register(readAnyContext);
  registry.register(writeConversation);
  registry.register(writeStatement);
  return registry;
}

function request(overrides: Partial<AllowlistRequest> = {}): AllowlistRequest {
  return {
    context: "question",
    role: "owner",
    state: { mode: "question", pendingAction: null },
    ...overrides,
  };
}

function names(tools: ToolDefinition<unknown>[]): string[] {
  return tools.map((tool) => tool.name);
}

describe("allowedTools", () => {
  it("returns only tools whose contexts include the requested context", () => {
    const registry = buildRegistry();

    expect(names(allowedTools(registry, request({ context: "question" })))).toEqual([
      "read_month_summary",
      "read_last_write",
    ]);
  });

  it("blocks a tool outside its context", () => {
    const registry = buildRegistry();

    expect(
      names(
        allowedTools(registry, request({ context: "statement", state: { mode: "statement", pendingAction: null } })),
      ),
    ).not.toContain("read_month_summary");
  });

  it("blocks write tools outside the conversation context, even when their contexts list it", () => {
    const registry = buildRegistry();

    const inStatement = names(
      allowedTools(registry, request({ context: "statement", state: { mode: "statement", pendingAction: null } })),
    );
    const inQuestion = names(allowedTools(registry, request({ context: "question" })));

    expect(inStatement).toEqual(["read_last_write"]);
    expect(inQuestion).not.toContain("create_card");
    expect(inQuestion).not.toContain("create_card_from_statement");
  });

  it("allows write tools in the conversation context when no pending action exists", () => {
    const registry = buildRegistry();

    expect(
      names(
        allowedTools(
          registry,
          request({ context: "conversation", state: { mode: "conversation", pendingAction: null } }),
        ),
      ),
    ).toEqual(["read_last_write", "create_card", "create_card_from_statement"]);
  });

  it("blocks new write tools while a pending action is in progress", () => {
    const registry = buildRegistry();

    expect(
      names(
        allowedTools(
          registry,
          request({ context: "conversation", state: { mode: "conversation", pendingAction: { tool: "create_card" } } }),
        ),
      ),
    ).toEqual(["read_last_write"]);
  });

  it("blocks everything for an unknown role (fail closed)", () => {
    const registry = buildRegistry();
    const unknownRole = "guest" as UserRole;

    expect(allowedTools(registry, request({ role: unknownRole, context: "question" }))).toEqual([]);
    expect(
      allowedTools(
        registry,
        request({ role: unknownRole, context: "conversation", state: { mode: "conversation", pendingAction: null } }),
      ),
    ).toEqual([]);
  });

  it("lets owner read in the question context", () => {
    const registry = buildRegistry();

    expect(names(allowedTools(registry, request({ role: "owner", context: "question" })))).toContain(
      "read_month_summary",
    );
  });

  it("does not throw for an empty registry", () => {
    expect(allowedTools(createToolRegistry(), request())).toEqual([]);
  });
});

describe("enforceAllowlist", () => {
  it("accepts an allowed tool and returns it", () => {
    const registry = buildRegistry();

    const result = enforceAllowlist(registry, request(), "read_month_summary");

    expect(result.ok).toBe(true);
    if (result.ok) expect(result.tool.name).toBe("read_month_summary");
  });

  it("rejects a tool outside the context with tool-not-allowed", () => {
    const registry = buildRegistry();

    expect(enforceAllowlist(registry, request({ context: "question" }), "create_card")).toEqual({
      ok: false,
      error: { code: "tool-not-allowed", message: "tool not allowed in this context" },
    });
  });

  it("rejects a write outside the conversation context", () => {
    const registry = buildRegistry();

    expect(
      enforceAllowlist(
        registry,
        request({ context: "statement", state: { mode: "statement", pendingAction: null } }),
        "create_card_from_statement",
      ),
    ).toEqual({ ok: false, error: { code: "tool-not-allowed", message: "tool not allowed in this context" } });
  });

  it("rejects a write while a pending action blocks it", () => {
    const registry = buildRegistry();

    expect(
      enforceAllowlist(
        registry,
        request({ context: "conversation", state: { mode: "conversation", pendingAction: { tool: "create_card" } } }),
        "create_card",
      ),
    ).toEqual({ ok: false, error: { code: "tool-not-allowed", message: "tool not allowed in this context" } });
  });

  it("rejects every tool for an unknown role", () => {
    const registry = buildRegistry();

    expect(enforceAllowlist(registry, request({ role: "guest" as UserRole }), "read_month_summary")).toEqual({
      ok: false,
      error: { code: "tool-not-allowed", message: "tool not allowed in this context" },
    });
  });

  it("rejects a tool that does not exist", () => {
    const registry = buildRegistry();

    expect(enforceAllowlist(registry, request(), "does_not_exist")).toEqual({
      ok: false,
      error: { code: "tool-not-allowed", message: "tool not allowed in this context" },
    });
  });

  it("blocks write tools when the state mode is not conversation, even if the context says so", () => {
    const registry = buildRegistry();
    const mismatch = request({ context: "conversation", state: { mode: "question", pendingAction: null } });

    expect(names(allowedTools(registry, mismatch))).toEqual(["read_last_write"]);
    expect(enforceAllowlist(registry, mismatch, "create_card")).toEqual({
      ok: false,
      error: { code: "tool-not-allowed", message: "tool not allowed in this context" },
    });
  });
});
