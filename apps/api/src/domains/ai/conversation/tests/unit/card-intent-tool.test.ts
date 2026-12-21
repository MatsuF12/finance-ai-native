import { describe, expect, it, vi } from "vitest";
import { createCardIntentTool } from "@/domains/ai/conversation/card-intent.tool";
import { allowlistRequestFor } from "@/domains/ai/conversation/conversation-state";
import { allowedTools, enforceAllowlist } from "@/domains/ai/tools/allowlist";
import { createToolRegistry } from "@/domains/ai/tools";
import type { ConversationState } from "@/domains/ai/tools/allowlist/conversation-state.types";
import type { UserRole } from "@/domains/ai/tools/allowlist/user-role.types";

const DRAFT = { name: "Nubank", issuer: "Nu Pagamentos", closingDay: 3, dueDay: 10 };
const CTX = { userId: "user-a", conversationId: "conv-1" };
const ACCOUNT_ID = "11111111-1111-4111-8111-111111111111";
const ALWAYS_OWNED = async () => true;
const NEVER_OWNED = async () => false;

function registry(lookup = ALWAYS_OWNED) {
  const registry = createToolRegistry();
  registry.register(createCardIntentTool(lookup));
  return registry;
}

function stateOf(mode: ConversationState["mode"], pendingAction: ConversationState["pendingAction"] = null) {
  return { mode, pendingAction };
}

describe("create_card intent in the allowlist", () => {
  it("is offered only in the conversation context with no pending action", () => {
    const state = stateOf("conversation");

    expect(allowedTools(registry(), allowlistRequestFor(state, "owner")).map((tool) => tool.name)).toEqual([
      "create_card",
    ]);
  });

  it("is never offered in the question context", () => {
    const state = stateOf("question");

    expect(allowedTools(registry(), allowlistRequestFor(state, "owner"))).toEqual([]);
    expect(enforceAllowlist(registry(), allowlistRequestFor(state, "owner"), "create_card")).toEqual({
      ok: false,
      error: { code: "tool-not-allowed", message: "tool not allowed in this context" },
    });
  });

  it("is blocked while any other pending action exists", () => {
    const state = stateOf("conversation", { tool: "edit_card" });

    expect(allowedTools(registry(), allowlistRequestFor(state, "owner"))).toEqual([]);
  });

  it("is blocked for a role other than owner", () => {
    const state = stateOf("conversation");

    expect(allowedTools(registry(), allowlistRequestFor(state, "guest" as UserRole))).toEqual([]);
  });
});

describe("create_card placeholder", () => {
  it("returns a pending action with the card preview and runs nothing else", async () => {
    const result = await registry().run("create_card", DRAFT, CTX, "conversation");

    expect(result).toEqual({
      ok: true,
      value: { kind: "pending-action", tool: "create_card", preview: DRAFT },
    });
  });

  it("rejects an input outside the strict schema before it runs", async () => {
    const result = await registry().run("create_card", { ...DRAFT, closingDay: 40 }, CTX, "conversation");

    expect(result).toEqual({ ok: false, error: { code: "invalid-arguments", message: "invalid arguments" } });
  });

  it("keeps the linked account in the preview when the user owns it", async () => {
    const lookup = vi.fn(ALWAYS_OWNED);

    const result = await registry(lookup).run("create_card", { ...DRAFT, accountId: ACCOUNT_ID }, CTX, "conversation");

    expect(lookup).toHaveBeenCalledWith("account", ACCOUNT_ID, "user-a");
    expect(result).toEqual({
      ok: true,
      value: { kind: "pending-action", tool: "create_card", preview: { ...DRAFT, accountId: ACCOUNT_ID } },
    });
  });

  it("refuses an account of another tenant before building the preview", async () => {
    const result = await registry(NEVER_OWNED).run(
      "create_card",
      { ...DRAFT, accountId: ACCOUNT_ID },
      CTX,
      "conversation",
    );

    expect(result).toEqual({ ok: false, error: { code: "not-found", message: "Conta não encontrada." } });
  });
});
