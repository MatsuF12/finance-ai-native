import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  callApi,
  cardPayload,
  countRows,
  createAccountFor,
  createTestApp,
  USER_A,
  USER_B,
  type TestApp,
} from "@/app/tests/support/test-app.support";

describe("FS-40: agnostic credit card entity", () => {
  let testApp: TestApp;

  beforeEach(async () => {
    testApp = await createTestApp();
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("saves a card whose name has 50 characters", async () => {
    const response = await callApi(testApp, USER_A, "POST", "/cards", cardPayload({ name: "a".repeat(50) }));

    expect(response.status).toBe(201);
  });

  it("FS-40 negative test: a 51-character name is rejected and writes no row", async () => {
    const response = await callApi(testApp, USER_A, "POST", "/cards", cardPayload({ name: "a".repeat(51) }));

    expect(response.status).toBe(400);
    expect(await countRows(testApp, "card")).toBe(0);
  });

  it.each([0, 32])("rejects closing day %i outside 1 to 31", async (closing_day) => {
    const response = await callApi(testApp, USER_A, "POST", "/cards", cardPayload({ closing_day }));

    expect(response.status).toBe(400);
  });

  it("FS-40 negative test: a source account given as free text is rejected and writes no row", async () => {
    const response = await callApi(testApp, USER_A, "POST", "/cards", cardPayload({ account_id: "Conta do Itaú" }));

    expect(response.status).toBe(400);
    expect(await countRows(testApp, "card")).toBe(0);
  });

  it("answers 404 when the source account belongs to another user", async () => {
    const accountOfA = await createAccountFor(testApp, USER_A);

    const response = await callApi(testApp, USER_B, "POST", "/cards", cardPayload({ account_id: accountOfA }));

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "account-not-found" });
    expect(await countRows(testApp, "card")).toBe(0);
  });

  it("lets two cards reference the same account", async () => {
    const accountId = await createAccountFor(testApp, USER_A);

    const first = await callApi(testApp, USER_A, "POST", "/cards", cardPayload({ account_id: accountId }));
    const second = await callApi(
      testApp,
      USER_A,
      "POST",
      "/cards",
      cardPayload({ name: "Segundo", account_id: accountId, closing_day: 20 }),
    );

    expect(first.status).toBe(201);
    expect(second.status).toBe(201);
  });

  it("keeps each card's own closing and due days", async () => {
    await callApi(testApp, USER_A, "POST", "/cards", cardPayload({ name: "Fecha dia 3", closing_day: 3, due_day: 10 }));
    await callApi(
      testApp,
      USER_A,
      "POST",
      "/cards",
      cardPayload({ name: "Fecha dia 20", closing_day: 20, due_day: 27 }),
    );

    const cards = (await (await callApi(testApp, USER_A, "GET", "/cards")).json()) as {
      name: string;
      closing_day: number;
      due_day: number;
    }[];

    expect(cards).toEqual([
      expect.objectContaining({ name: "Fecha dia 3", closing_day: 3, due_day: 10 }),
      expect.objectContaining({ name: "Fecha dia 20", closing_day: 20, due_day: 27 }),
    ]);
  });
});
