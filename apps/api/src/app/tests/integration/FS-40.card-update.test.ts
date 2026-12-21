import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  callApi,
  cardPayload,
  createAccountFor,
  createTestApp,
  USER_A,
  USER_B,
  type TestApp,
} from "@/app/tests/support/test-app.support";

describe("FS-40: a card is edited field by field", () => {
  let testApp: TestApp;
  let cardId: string;

  beforeEach(async () => {
    testApp = await createTestApp();
    const card = (await (
      await callApi(testApp, USER_A, "POST", "/cards", cardPayload({ issuer: "Nubank", closing_day: 3 }))
    ).json()) as { id: string };
    cardId = card.id;
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("accepts a 50-character name and refuses a 51-character one", async () => {
    const accepted = await patch({ name: "a".repeat(50) });
    const refused = await patch({ name: "a".repeat(51) });

    expect(accepted.status).toBe(200);
    expect(refused.status).toBe(400);
  });

  it("changes only the fields sent and keeps the rest", async () => {
    const response = await patch({ closing_day: 5 });

    expect(await response.json()).toMatchObject({ name: "Cartão", issuer: "Nubank", closing_day: 5, due_day: 10 });
  });

  it("clears an optional field when it is sent as null", async () => {
    const response = await patch({ issuer: null });

    expect(await response.json()).toMatchObject({ issuer: null });
  });

  it("refuses an empty patch and unknown fields", async () => {
    const empty = await patch({});
    const unknown = await patch({ parent_id: cardId });

    expect(empty.status).toBe(400);
    expect(unknown.status).toBe(400);
  });

  it("refuses a day outside 1 to 31", async () => {
    expect((await patch({ closing_day: 32 })).status).toBe(400);
  });

  it("refuses an account that belongs to another user", async () => {
    const foreignAccount = await createAccountFor(testApp, USER_B, "Conta de B");

    const response = await patch({ account_id: foreignAccount });

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "account-not-found" });
  });

  it("hides another user's card from the update", async () => {
    const response = await callApi(testApp, USER_B, "PATCH", `/cards/${cardId}`, { name: "Invadido" });

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "card-not-found" });
  });

  it("reports the card's projected balance with its linked account", async () => {
    const accountId = await createAccountFor(testApp, USER_A, "Conta corrente");
    await patch({ account_id: accountId });

    const detail = await callApi(testApp, USER_A, "GET", `/cards/${cardId}`);

    expect(await detail.json()).toMatchObject({ account_id: accountId, projected_balance: "0.00" });
  });

  function patch(body: Record<string, unknown>) {
    return callApi(testApp, USER_A, "PATCH", `/cards/${cardId}`, body);
  }
});
