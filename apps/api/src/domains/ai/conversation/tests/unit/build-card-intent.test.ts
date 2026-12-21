import { describe, expect, it } from "vitest";
import { buildCardIntent } from "@/domains/ai/conversation/build-card-intent";

const COMPLETE_DRAFT = { name: "Nubank", issuer: "Nu Pagamentos", closingDay: 3, dueDay: 10 };
const ACCOUNT_ID = "11111111-1111-4111-8111-111111111111";

describe("buildCardIntent", () => {
  it("reports the next missing field without a preview", () => {
    expect(buildCardIntent({ name: "Nubank" })).toEqual({ status: "incomplete", missing: "issuer" });
  });

  it("rejects a closing day outside 1 to 31", () => {
    expect(buildCardIntent({ ...COMPLETE_DRAFT, closingDay: 0 })).toEqual({ status: "invalid", field: "closingDay" });
    expect(buildCardIntent({ ...COMPLETE_DRAFT, closingDay: 32 })).toEqual({ status: "invalid", field: "closingDay" });
  });

  it("rejects a due day outside 1 to 31", () => {
    expect(buildCardIntent({ ...COMPLETE_DRAFT, dueDay: 0 })).toEqual({ status: "invalid", field: "dueDay" });
  });

  it("rejects fields the schema does not know", () => {
    expect(buildCardIntent({ ...COMPLETE_DRAFT, userId: "user-b" })).toEqual({ status: "invalid", field: "draft" });
  });

  it("rejects a non-object draft", () => {
    expect(buildCardIntent("Nubank")).toEqual({ status: "invalid", field: "draft" });
  });

  it("builds a ready preview with only the card data", () => {
    expect(buildCardIntent(COMPLETE_DRAFT)).toEqual({ status: "ready", preview: COMPLETE_DRAFT });
  });

  it("keeps the optional limit and linked account in the preview", () => {
    expect(buildCardIntent({ ...COMPLETE_DRAFT, limitCents: 500000, accountId: ACCOUNT_ID })).toEqual({
      status: "ready",
      preview: { ...COMPLETE_DRAFT, limitCents: 500000, accountId: ACCOUNT_ID },
    });
  });

  it("trims the name and issuer", () => {
    expect(buildCardIntent({ ...COMPLETE_DRAFT, name: "  Nubank  " })).toMatchObject({
      status: "ready",
      preview: { name: "Nubank" },
    });
  });
});
