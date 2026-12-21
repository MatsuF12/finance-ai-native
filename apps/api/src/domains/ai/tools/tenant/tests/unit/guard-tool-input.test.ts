import { describe, expect, it } from "vitest";
import { z } from "zod";
import type { ToolContext } from "@/domains/ai/tools/tool.types";
import { guardToolInput } from "@/domains/ai/tools/tenant/guard-tool-input";
import type { OwnershipLookup } from "@/domains/ai/tools/tenant/ownership.types";

const OWNER = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const OTHER = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const CARD_ID = "11111111-1111-4111-8111-111111111111";
const ACCOUNT_ID = "33333333-3333-4333-8333-333333333333";
const TRANSACTION_ID = "44444444-4444-4444-8444-444444444444";

const ctx: ToolContext = { userId: OWNER, conversationId: null };

function fakeLookup(owners: Record<string, string>) {
  const calls: Array<{ resource: string; id: string; userId: string }> = [];
  const lookup: OwnershipLookup = async (resource, id, userId) => {
    calls.push({ resource, id, userId });
    return owners[`${resource}:${id}`] === userId;
  };
  return { lookup, calls };
}

describe("guardToolInput", () => {
  it("fails with not-found when a referenced card belongs to another user", async () => {
    const { lookup } = fakeLookup({ [`card:${CARD_ID}`]: OTHER });

    const result = await guardToolInput(lookup, ctx, [{ resource: "card", id: CARD_ID }]);

    expect(result).toEqual({
      ok: false,
      error: { code: "not-found", message: "Cartão não encontrado." },
    });
  });

  it("returns ok when every referenced resource belongs to the user", async () => {
    const { lookup } = fakeLookup({ [`card:${CARD_ID}`]: OWNER, [`account:${ACCOUNT_ID}`]: OWNER });

    const result = await guardToolInput(lookup, ctx, [
      { resource: "card", id: CARD_ID },
      { resource: "account", id: ACCOUNT_ID },
    ]);

    expect(result).toEqual({ ok: true });
  });

  it("stops at the first foreign resource in the list", async () => {
    const { lookup, calls } = fakeLookup({
      [`card:${CARD_ID}`]: OWNER,
      [`account:${ACCOUNT_ID}`]: OTHER,
      [`transaction:${TRANSACTION_ID}`]: OWNER,
    });

    const result = await guardToolInput(lookup, ctx, [
      { resource: "card", id: CARD_ID },
      { resource: "account", id: ACCOUNT_ID },
      { resource: "transaction", id: TRANSACTION_ID },
    ]);

    expect(result).toEqual({
      ok: false,
      error: { code: "not-found", message: "Conta não encontrada." },
    });
    expect(calls.map((call) => call.resource)).toEqual(["card", "account"]);
  });

  it("ignores a userId sent by the model and checks with the context user", async () => {
    const inputSchema = z.object({ cardId: z.uuid() });
    const input = inputSchema.parse({ cardId: CARD_ID, userId: OTHER });
    const { lookup, calls } = fakeLookup({ [`card:${CARD_ID}`]: OWNER });

    const result = await guardToolInput(lookup, ctx, [{ resource: "card", id: input.cardId }]);

    expect(result).toEqual({ ok: true });
    expect(calls).toEqual([{ resource: "card", id: CARD_ID, userId: OWNER }]);
  });
});
