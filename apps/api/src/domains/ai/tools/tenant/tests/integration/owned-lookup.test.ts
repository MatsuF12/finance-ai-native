import { afterEach, describe, expect, it } from "vitest";
import { createOwnedLookup } from "@/domains/ai/tools/tenant/owned-lookup";
import {
  callApi,
  cardPayload,
  createTestApp,
  USER_A,
  USER_B,
  type TestApp,
} from "@/app/tests/support/test-app.support";

describe("tenant ownership lookup on PGlite", () => {
  let testApp: TestApp | undefined;

  afterEach(async () => {
    await testApp?.db.close();
    testApp = undefined;
  });

  it("finds a card only for the user who owns it", async () => {
    testApp = await createTestApp();
    const card = (await (await callApi(testApp, USER_A, "POST", "/cards", cardPayload())).json()) as { id: string };
    const lookup = createOwnedLookup(testApp.db);

    expect(await lookup("card", card.id, USER_A)).toBe(true);
    expect(await lookup("card", card.id, USER_B)).toBe(false);
  });

  it("treats a malformed id as not found", async () => {
    testApp = await createTestApp();
    const lookup = createOwnedLookup(testApp.db);

    expect(await lookup("card", "not-a-uuid", USER_A)).toBe(false);
  });
});
