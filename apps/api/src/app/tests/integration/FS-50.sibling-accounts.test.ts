import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  callApi,
  createAccountFor,
  createTestApp,
  postTransferLeg,
  USER_A,
  type TestApp,
} from "@/app/tests/support/test-app.support";

interface AccountBody {
  actual_balance: string;
}

describe("FS-50: multiple sibling accounts per user", () => {
  let testApp: TestApp;

  beforeEach(async () => {
    testApp = await createTestApp();
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("the user total equals the balance of the only account", async () => {
    const account = await createAccountFor(testApp, USER_A);
    await postTransferLeg(testApp, USER_A, { account_id: account, direction: "out", amount: "120.00" });

    expect(await totalOfAccounts()).toBe(-120);
  });

  it("the user total equals the sum of two accounts", async () => {
    const checking = await createAccountFor(testApp, USER_A);
    const savings = await createAccountFor(testApp, USER_A);
    await postTransferLeg(testApp, USER_A, { account_id: checking, direction: "out", amount: "120.00" });
    await postTransferLeg(testApp, USER_A, { account_id: savings, direction: "in", amount: "50.00" });

    expect(await totalOfAccounts()).toBe(-70);
  });

  it("FS-50 negative test: a third account is accepted as a sibling, with no parent", async () => {
    await createAccountFor(testApp, USER_A);
    await createAccountFor(testApp, USER_A);

    const response = await callApi(testApp, USER_A, "POST", "/accounts", { name: "Terceira" });

    expect(response.status).toBe(201);
    const rows = await testApp.db.query(`SELECT parent_id FROM account WHERE user_id = $1`, [USER_A]);
    expect(rows).toHaveLength(3);
    expect(rows.every((row) => row.parent_id === null)).toBe(true);
  });

  async function totalOfAccounts(): Promise<number> {
    const response = await callApi(testApp, USER_A, "GET", "/accounts");
    const accounts = (await response.json()) as AccountBody[];
    return accounts.reduce((sum, account) => sum + Number(account.actual_balance), 0);
  }
});
