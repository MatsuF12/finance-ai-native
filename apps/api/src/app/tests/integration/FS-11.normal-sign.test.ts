import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  callApi,
  countRows,
  createAccountFor,
  createTestApp,
  USER_A,
  type TestApp,
} from "@/app/tests/support/test-app.support";

describe("FS-11: sign of a normal transaction follows its direction", () => {
  let testApp: TestApp;
  let accountId: string;

  beforeEach(async () => {
    testApp = await createTestApp();
    accountId = await createAccountFor(testApp, USER_A);
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("stores an expense entered as R$ 42,50 with a negative sign", async () => {
    const response = await post({ direction: "expense", amount: "42.50" });

    expect(await response.json()).toMatchObject({ type: "normal", amount: "-42.50" });
  });

  it("stores an income entered as R$ 300,00 with a positive sign", async () => {
    const response = await post({ direction: "income", amount: "300.00" });

    expect(await response.json()).toMatchObject({ amount: "300.00" });
  });

  it("FS-11 negative test: an expense sent with a positive value is never stored as positive", async () => {
    const response = await post({ direction: "expense", amount: "-42.50" });

    expect(response.status).toBe(400);
    expect(await countRows(testApp, '"transaction"')).toBe(0);
  });

  it("requires a direction for a normal transaction", async () => {
    const response = await post({ direction: undefined, amount: "42.50" });

    expect(response.status).toBe(400);
  });

  function post(overrides: Record<string, unknown>) {
    return callApi(testApp, USER_A, "POST", "/transactions", {
      type: "normal",
      description: "Mercado",
      purchase_date: "2026-11-05",
      competence_month: "2026-11-01",
      account_id: accountId,
      ...overrides,
    });
  }
});
