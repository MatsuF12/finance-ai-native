import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { callApi, createTestApp, USER_A, type TestApp } from "@/app/tests/support/test-app.support";

interface AccountJson {
  id: string;
  name: string;
  institution: string | null;
  type: string;
  actual_balance: string;
  projected_balance: string;
}

describe("FS-49: bank institution as an account label", () => {
  let testApp: TestApp;
  let accountId: string;

  beforeEach(async () => {
    testApp = await createTestApp();
    const response = await callApi(testApp, USER_A, "POST", "/accounts", {
      name: "Conta corrente",
      institution: "Nubank",
      anchor_balance: "4000.00",
      anchor_cutoff_date: "2026-09-01",
    });
    accountId = ((await response.json()) as { id: string }).id;
    await callApi(testApp, USER_A, "POST", "/transactions", {
      type: "normal",
      direction: "expense",
      description: "Mercado",
      amount: "500.00",
      purchase_date: "2026-10-10",
      competence_month: "2026-10-01",
      account_id: accountId,
    });
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("FS-49 negative test: changing the institution leaves both balances unchanged", async () => {
    const before = await readAccount();

    const response = await patch({ institution: "Caixa" });
    const after = (await response.json()) as AccountJson;

    expect(response.status).toBe(200);
    expect(after.institution).toBe("Caixa");
    expect(after.actual_balance).toBe(before.actual_balance);
    expect(after.projected_balance).toBe(before.projected_balance);
  });

  it("the institution filter returns only the accounts with that label", async () => {
    await patch({ institution: "Caixa" });
    await callApi(testApp, USER_A, "POST", "/accounts", { name: "Carteira", institution: "Nubank" });

    const caixa = (await (
      await callApi(testApp, USER_A, "GET", "/accounts?institution=Caixa")
    ).json()) as AccountJson[];
    const nubank = (await (
      await callApi(testApp, USER_A, "GET", "/accounts?institution=Nubank")
    ).json()) as AccountJson[];

    expect(caixa.map((account) => account.id)).toEqual([accountId]);
    expect(nubank).toHaveLength(1);
  });

  it("the institution can be cleared, and the account stays valid", async () => {
    const response = await patch({ institution: null });

    expect(await response.json()).toMatchObject({ institution: null, actual_balance: "3500.00" });
  });

  it("changes the name and the type as labels, with no balance change", async () => {
    const before = await readAccount();

    const response = await patch({ name: "Salário", type: "salary_account" });
    const after = (await response.json()) as AccountJson;

    expect(after).toMatchObject({ name: "Salário", type: "salary_account" });
    expect(after.actual_balance).toBe(before.actual_balance);
  });

  it("FS-46 negative test: a parent_id is refused, so no hierarchy enters the account", async () => {
    const response = await patch({ parent_id: accountId });

    expect(response.status).toBe(400);
  });

  it("refuses an empty edit", async () => {
    expect((await patch({})).status).toBe(400);
  });

  function patch(body: Record<string, unknown>) {
    return callApi(testApp, USER_A, "PATCH", `/accounts/${accountId}`, body);
  }

  async function readAccount(): Promise<AccountJson> {
    return (await (await callApi(testApp, USER_A, "GET", `/accounts/${accountId}`)).json()) as AccountJson;
  }
});
