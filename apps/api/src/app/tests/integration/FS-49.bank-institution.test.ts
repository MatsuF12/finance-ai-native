import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  balanceOf,
  callApi,
  createTestApp,
  postTransferLeg,
  USER_A,
  USER_B,
  type TestApp,
} from "@/app/tests/support/test-app.support";

interface AccountBody {
  id: string;
  institution: string | null;
  actual_balance: string;
}

describe("FS-49: bank institution as account attribute", () => {
  let testApp: TestApp;
  let nubank: string;

  beforeEach(async () => {
    testApp = await createTestApp();
    nubank = await createNamedAccount("Nubank");
    await createNamedAccount("Caixa");
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("the institution filter returns only the accounts of that bank and sums only them", async () => {
    await postTransferLeg(testApp, USER_A, { account_id: nubank, direction: "out", amount: "100.00" });

    const accounts = await listAccounts("Nubank");

    expect(accounts.map((account) => account.institution)).toEqual(["Nubank"]);
    expect(accounts.reduce((sum, account) => sum + Number(account.actual_balance), 0)).toBe(-100);
  });

  it("an account without an institution is accepted", async () => {
    const response = await callApi(testApp, USER_A, "POST", "/accounts", { name: "Carteira" });

    expect(response.status).toBe(201);
    expect(((await response.json()) as AccountBody).institution).toBeNull();
  });

  it("FS-49 negative test: changing the institution moves no balance and creates no entity", async () => {
    await postTransferLeg(testApp, USER_A, { account_id: nubank, direction: "out", amount: "100.00" });

    const response = await callApi(testApp, USER_A, "PATCH", `/accounts/${nubank}`, { institution: "Caixa" });

    expect(response.status).toBe(200);
    expect(await balanceOf(testApp, USER_A, nubank)).toBe("-100.00");
    expect(await listAccounts("Caixa")).toHaveLength(2);
    expect(await listAccounts("Nubank")).toHaveLength(0);
    expect(await countAccounts()).toBe(2);
  });

  it("another user cannot change the institution of an account (404)", async () => {
    const response = await callApi(testApp, USER_B, "PATCH", `/accounts/${nubank}`, { institution: "Caixa" });

    expect(response.status).toBe(404);
    expect(await listAccounts("Nubank")).toHaveLength(1);
  });

  async function createNamedAccount(institution: string): Promise<string> {
    const response = await callApi(testApp, USER_A, "POST", "/accounts", { name: "Conta", institution });
    return ((await response.json()) as AccountBody).id;
  }

  async function listAccounts(institution: string): Promise<AccountBody[]> {
    const response = await callApi(testApp, USER_A, "GET", `/accounts?institution=${institution}`);
    return (await response.json()) as AccountBody[];
  }

  async function countAccounts(): Promise<number> {
    const [row] = await testApp.db.query(`SELECT count(*)::int AS n FROM account WHERE user_id = $1`, [USER_A]);
    return Number(row?.n);
  }
});
