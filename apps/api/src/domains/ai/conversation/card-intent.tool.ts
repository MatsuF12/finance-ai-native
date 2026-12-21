import type { WriteToolDefinition } from "@/domains/ai/tools/tool.types";
import type { OwnershipLookup } from "@/domains/ai/tools/tenant/ownership.types";
import { guardToolInput } from "@/domains/ai/tools/tenant/guard-tool-input";
import { cardIntentSchema, type CardIntent } from "@/domains/ai/conversation/card-intent.types";

export function createCardIntentTool(lookup: OwnershipLookup): WriteToolDefinition<CardIntent> {
  return {
    name: "create_card",
    description: "Propõe a criação de um cartão. A proposta não é executada até o usuário confirmar.",
    risk: "write",
    contexts: ["conversation"],
    inputSchema: cardIntentSchema,
    execute: async (input, ctx) => {
      if (input.accountId !== undefined) {
        const owned = await guardToolInput(lookup, ctx, [{ resource: "account", id: input.accountId }]);
        if (!owned.ok) return owned;
      }
      return { ok: true, value: { kind: "pending-action", tool: "create_card", preview: input } };
    },
  };
}
