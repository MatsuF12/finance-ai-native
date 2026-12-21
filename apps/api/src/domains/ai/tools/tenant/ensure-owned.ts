import type { OwnedResource, OwnershipLookup } from "@/domains/ai/tools/tenant/ownership.types";

export interface OwnershipCheck {
  resource: OwnedResource;
  id: string;
  userId: string;
}

export type OwnershipResult = { ok: true } | { ok: false; error: { code: "not-found"; message: string } };

export async function assertOwned(lookup: OwnershipLookup, check: OwnershipCheck): Promise<OwnershipResult> {
  const owned = await lookup(check.resource, check.id, check.userId);
  if (owned) return { ok: true };
  return { ok: false, error: { code: "not-found", message: NOT_FOUND_MESSAGES[check.resource] } };
}

const NOT_FOUND_MESSAGES: Record<OwnedResource, string> = {
  card: "Cartão não encontrado.",
  account: "Conta não encontrada.",
  category: "Categoria não encontrada.",
  transaction: "Lançamento não encontrado.",
  budget: "Orçamento não encontrado.",
};
