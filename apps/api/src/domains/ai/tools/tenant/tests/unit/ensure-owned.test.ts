import { describe, expect, it } from "vitest";
import { assertOwned } from "@/domains/ai/tools/tenant/ensure-owned";
import type { OwnershipLookup } from "@/domains/ai/tools/tenant/ownership.types";

const OWNER = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const OTHER = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const CARD_ID = "11111111-1111-4111-8111-111111111111";
const MISSING_ID = "22222222-2222-4222-8222-222222222222";

function fakeLookup(owners: Record<string, string>): OwnershipLookup {
  return async (resource, id, userId) => owners[`${resource}:${id}`] === userId;
}

describe("assertOwned", () => {
  it("returns not-found for a card that belongs to another user", async () => {
    const lookup = fakeLookup({ [`card:${CARD_ID}`]: OTHER });

    const result = await assertOwned(lookup, { resource: "card", id: CARD_ID, userId: OWNER });

    expect(result).toEqual({
      ok: false,
      error: { code: "not-found", message: "Cartão não encontrado." },
    });
  });

  it("returns the same error for a foreign card and a missing card", async () => {
    const lookup = fakeLookup({ [`card:${CARD_ID}`]: OTHER });

    const foreign = await assertOwned(lookup, { resource: "card", id: CARD_ID, userId: OWNER });
    const missing = await assertOwned(lookup, { resource: "card", id: MISSING_ID, userId: OWNER });

    expect(foreign).toEqual(missing);
  });

  it("returns ok for a card that belongs to the user", async () => {
    const lookup = fakeLookup({ [`card:${CARD_ID}`]: OWNER });

    const result = await assertOwned(lookup, { resource: "card", id: CARD_ID, userId: OWNER });

    expect(result).toEqual({ ok: true });
  });
});
