import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  callApi,
  cardPayload,
  correctionPayload,
  countRows,
  createAccountFor,
  createTestApp,
  USER_A,
  type TestApp,
} from "@/app/tests/support/test-app.support";

const REQUIRED_CORRECTION_FIELDS = ["type", "description", "amount", "purchase_date", "competence_month"];

describe("FS-30: Zod as single source, strict persist validation", () => {
  let testApp: TestApp;
  let accountId: string;

  beforeEach(async () => {
    testApp = await createTestApp();
    accountId = await createAccountFor(testApp, USER_A);
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it.each(REQUIRED_CORRECTION_FIELDS)("FS-30 negative test: a correction without %s writes no row", async (field) => {
    const payload: Record<string, unknown> = correctionPayload({ account_id: accountId });
    delete payload[field];

    const response = await callApi(testApp, USER_A, "POST", "/transactions", payload);

    expect(response.status).toBe(400);
    expect(await countRows(testApp, '"transaction"')).toBe(0);
  });

  it("FS-30 negative test: a card without a name writes no row", async () => {
    const payload: Record<string, unknown> = cardPayload();
    delete payload.name;

    const response = await callApi(testApp, USER_A, "POST", "/cards", payload);

    expect(response.status).toBe(400);
    expect(await countRows(testApp, "card")).toBe(0);
  });

  it.each(["12,50", "10.005", "abc"])("rejects amount %j instead of rounding it, and writes no row", async (amount) => {
    const response = await callApi(
      testApp,
      USER_A,
      "POST",
      "/transactions",
      correctionPayload({ amount, account_id: accountId }),
    );

    expect(response.status).toBe(400);
    expect(await countRows(testApp, '"transaction"')).toBe(0);
  });

  it("writes exactly one row for a complete payload", async () => {
    const response = await callApi(
      testApp,
      USER_A,
      "POST",
      "/transactions",
      correctionPayload({ account_id: accountId }),
    );

    expect(response.status).toBe(201);
    expect(await countRows(testApp, '"transaction"')).toBe(1);
  });
});
