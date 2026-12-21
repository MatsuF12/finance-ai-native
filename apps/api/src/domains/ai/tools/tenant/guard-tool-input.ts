import type { ToolContext } from "@/domains/ai/tools/tool.types";
import { assertOwned, type OwnershipResult } from "@/domains/ai/tools/tenant/ensure-owned";
import type { OwnedResource, OwnershipLookup } from "@/domains/ai/tools/tenant/ownership.types";

export interface OwnedReference {
  resource: OwnedResource;
  id: string;
}

export async function guardToolInput(
  lookup: OwnershipLookup,
  ctx: ToolContext,
  references: readonly OwnedReference[],
): Promise<OwnershipResult> {
  for (const reference of references) {
    const result = await assertOwned(lookup, { ...reference, userId: ctx.userId });
    if (!result.ok) return result;
  }
  return { ok: true };
}
