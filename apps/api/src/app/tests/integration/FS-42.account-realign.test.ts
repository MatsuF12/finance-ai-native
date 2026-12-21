import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { callApi, createTestApp, USER_A, USER_B, type TestApp } from "@/app/tests/support/test-app.support";

interface AccountJson {
  id: string;
  anchor_balance: string;
  anchor_cutoff_date: string;
  actual_balance: string;
  projected_balance: string;
  projected_balance_at: string | null;
}

describe("FS-42: the account's anchor is realigned and both balances are recalculated", () => {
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
    await expense("2026-08-20", "100.00");
    await expense("2026-10-10", "500.00");
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("starts at the anchor and counts only movements on or after the cut", async () => {
    expect((await readAccount()).actual_balance).toBe("3500.00");
  });

  it("realigns to a new anchor and cut, and recalculates the real and projected balances", async () => {
    const response = await patch({ anchor_balance: "1000.00", anchor_cutoff_date: "2026-10-01" });
    const account = (await response.json()) as AccountJson;

    expect(response.status).toBe(200);
    expect(account).toMatchObject({
      anchor_balance: "1000.00",
      anchor_cutoff_date: "2026-10-01",
      actual_balance: "500.00",
      projected_balance: "500.00",
    });
    expect(account.projected_balance_at).not.toBeNull();
  });

  it("an earlier cut counts the movements that the old cut ignored", async () => {
    await patch({ anchor_balance: "1000.00", anchor_cutoff_date: "2026-08-01" });

    expect((await readAccount()).actual_balance).toBe("400.00");
  });

  it("a realignment needs the anchor and its cut together (ADR-035)", async () => {
    expect((await patch({ anchor_balance: "1000.00" })).status).toBe(400);
    expect((await patch({ anchor_cutoff_date: "2026-10-01" })).status).toBe(400);
  });

  it("hides another user's account from the realignment", async () => {
    const response = await callApi(testApp, USER_B, "PATCH", `/accounts/${accountId}`, {
      anchor_balance: "1.00",
      anchor_cutoff_date: "2026-10-01",
    });

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "account-not-found" });
  });

  function patch(body: Record<string, unknown>) {
    return callApi(testApp, USER_A, "PATCH", `/accounts/${accountId}`, body);
  }

  async function expense(purchaseDate: string, amount: string) {
    const response = await callApi(testApp, USER_A, "POST", "/transactions", {
      type: "normal",
      direction: "expense",
      description: "Movimento",
      amount,
      purchase_date: purchaseDate,
      competence_month: `${purchaseDate.slice(0, 7)}-01`,
      account_id: accountId,
    });
    expect(response.status).toBe(201);
  }

  async function readAccount(): Promise<AccountJson> {
    return (await (await callApi(testApp, USER_A, "GET", `/accounts/${accountId}`)).json()) as AccountJson;
  }
});
