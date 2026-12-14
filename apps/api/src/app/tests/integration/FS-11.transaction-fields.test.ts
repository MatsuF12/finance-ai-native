import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  callApi,
  correctionPayload,
  createAccountFor,
  createTestApp,
  USER_A,
  type TestApp,
} from "@/app/tests/support/test-app.support";

describe("FS-11: core transaction field set", () => {
  let testApp: TestApp;
  let accountId: string;

  beforeEach(async () => {
    testApp = await createTestApp();
    accountId = await createAccountFor(testApp, USER_A);
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("uses the default establishment when none is given", async () => {
    const response = await post(correctionPayload({ account_id: accountId }));

    expect(await response.json()).toMatchObject({ merchant: "Não identificado" });
  });

  it("stores the signed amount as sent, with a negative sign kept as negative", async () => {
    const response = await post(correctionPayload({ amount: "-42.50", account_id: accountId }));

    expect(await response.json()).toMatchObject({ amount: "-42.50" });
  });

  it("captures no location when none is given", async () => {
    const response = await post(correctionPayload({ account_id: accountId }));

    expect(await response.json()).toMatchObject({ location: null, tags: [] });
  });

  it("FS-11 negative test: a stored negative amount never comes back positive", async () => {
    const response = await post(correctionPayload({ amount: "-42.50", account_id: accountId }));
    const body = (await response.json()) as { amount: string };

    expect(body.amount.startsWith("-")).toBe(true);
    expect(body.amount).not.toBe("42.50");
  });

  async function post(payload: Record<string, unknown>) {
    const response = await callApi(testApp, USER_A, "POST", "/transactions", payload);
    expect(response.status).toBe(201);
    return response;
  }
});
