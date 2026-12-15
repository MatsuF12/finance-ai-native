import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { callApi, createAccountFor, createTestApp, USER_A, type TestApp } from "@/app/tests/support/test-app.support";

describe("FS-46: flat account model with reserved parent_id", () => {
  let testApp: TestApp;

  beforeEach(async () => {
    testApp = await createTestApp();
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("stores a new account with no parent", async () => {
    const accountId = await createAccountFor(testApp, USER_A);

    const [row] = await testApp.db.query(`SELECT parent_id FROM account WHERE id = $1`, [accountId]);

    expect(row?.parent_id).toBeNull();
  });

  it("FS-46 negative test: a hierarchy in the request is rejected and no account is created", async () => {
    const root = await createAccountFor(testApp, USER_A);

    const response = await callApi(testApp, USER_A, "POST", "/accounts", { name: "Filha", parent_id: root });

    expect(response.status).toBe(400);
    const accounts = await callApi(testApp, USER_A, "GET", "/accounts");
    expect(await accounts.json()).toHaveLength(1);
  });
});
