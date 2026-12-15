import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { confirmBatch, uploadStatement } from "@/app/tests/support/statement-pdf.support";
import {
  balanceOf,
  callApi,
  countRows,
  createTestApp,
  postCorrectionFor,
  projectedBalanceOf,
  USER_A,
  USER_B,
  type TestApp,
} from "@/app/tests/support/test-app.support";

const BAKERY_LINES = ["05/11/2026 PADARIA CENTRAL -42,50", "Total da fatura -42,50"];

interface AccountBody {
  actual_balance: string;
  projected_balance: string;
}

describe("FS-42: account type, anchor balance and real balance", () => {
  let testApp: TestApp;

  beforeEach(async () => {
    testApp = await createTestApp();
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("stores the type and the anchor, and starts the real balance at the anchor", async () => {
    const response = await callApi(testApp, USER_A, "POST", "/accounts", {
      name: "Reserva",
      type: "savings_account",
      anchor_balance: "1500.00",
      anchor_cutoff_date: "2026-11-01",
    });

    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({
      type: "savings_account",
      anchor_balance: "1500.00",
      anchor_cutoff_date: "2026-11-01",
      actual_balance: "1500.00",
      projected_balance: "1500.00",
    });
  });

  it("an account without type or anchor is a checking account with a zero anchor", async () => {
    const response = await callApi(testApp, USER_A, "POST", "/accounts", { name: "Corrente" });

    expect(await response.json()).toMatchObject({
      type: "checking_account",
      anchor_balance: "0.00",
      anchor_cutoff_date: null,
      actual_balance: "0.00",
    });
  });

  it("FS-42 negative test: a type outside the fixed set is refused, and no account is written", async () => {
    const response = await callApi(testApp, USER_A, "POST", "/accounts", { name: "Cripto", type: "crypto" });

    expect(response.status).toBe(400);
    expect(await testApp.db.query("SELECT id FROM account")).toEqual([]);
  });

  it("FS-42 negative test: a non-zero anchor without its cutoff date is refused", async () => {
    const response = await callApi(testApp, USER_A, "POST", "/accounts", {
      name: "Sem data",
      anchor_balance: "900.00",
    });

    expect(response.status).toBe(400);
    expect(await testApp.db.query("SELECT id FROM account")).toEqual([]);
  });

  it("an ordinary posting moves the real balance by its signed amount", async () => {
    const accountId = await anchoredAccount("1500.00", "2026-11-01");

    const response = await postCorrectionFor(testApp, USER_A, {
      type: "normal",
      direction: "expense",
      amount: "200.00",
      account_id: accountId,
      purchase_date: "2026-12-05",
      competence_month: "2026-12-01",
    });

    expect(response.status).toBe(201);
    expect(await balanceOf(testApp, USER_A, accountId)).toBe("1300.00");
  });

  it("FS-42 negative test: a posting dated before the anchor cutoff is recorded but moves no balance", async () => {
    const accountId = await anchoredAccount("1500.00", "2026-11-01");

    const response = await postCorrectionFor(testApp, USER_A, {
      type: "normal",
      direction: "expense",
      amount: "200.00",
      account_id: accountId,
      purchase_date: "2026-10-20",
      competence_month: "2026-10-01",
    });

    expect(response.status).toBe(201);
    expect(await countRows(testApp, '"transaction"')).toBe(1);
    expect(await balanceOf(testApp, USER_A, accountId)).toBe("1500.00");
  });

  it("the user total equals the sum of the real balances of the accounts", async () => {
    await anchoredAccount("1500.00", "2026-11-01");
    await anchoredAccount("-300.00", "2026-11-01");

    const accounts = (await (await callApi(testApp, USER_A, "GET", "/accounts")).json()) as AccountBody[];

    expect(accounts.reduce((total, account) => total + Number(account.actual_balance), 0)).toBe(1200);
  });

  it("FS-42 negative test: the projected balance is read from storage, not computed on read", async () => {
    const accountId = await anchoredAccount("1500.00", "2026-11-01");
    await testApp.db.query(`UPDATE account SET projected_balance = 999 WHERE id = $1`, [accountId]);

    expect(await projectedBalanceOf(testApp, USER_A, accountId)).toBe("999.00");
  });

  it("a statement import completion recalculates the projected balance and stamps it", async () => {
    const accountId = await anchoredAccount("1500.00", "2026-11-01");
    await testApp.db.query(`UPDATE account SET projected_balance = 999 WHERE id = $1`, [accountId]);
    const importId = (
      (await (await uploadStatement(testApp, USER_A, BAKERY_LINES, accountId)).json()) as { id: string }
    ).id;

    await confirmBatch(testApp, USER_A, [importId]);
    const completed = await callApi(testApp, USER_A, "POST", `/imports/${importId}/complete`);

    expect(completed.status).toBe(200);
    expect(await projectedBalanceOf(testApp, USER_A, accountId)).toBe("1457.50");
    const [row] = await testApp.db.query(`SELECT projected_balance_at FROM account WHERE id = $1`, [accountId]);
    expect(row?.projected_balance_at).not.toBeNull();
  });

  it("answers 404 when another user reads the account", async () => {
    const accountId = await anchoredAccount("1500.00", "2026-11-01");

    const response = await callApi(testApp, USER_B, "GET", `/accounts/${accountId}`);

    expect(response.status).toBe(404);
  });

  async function anchoredAccount(anchor: string, cutoff: string): Promise<string> {
    const response = await callApi(testApp, USER_A, "POST", "/accounts", {
      name: `Conta ${anchor}`,
      anchor_balance: anchor,
      anchor_cutoff_date: cutoff,
    });
    return ((await response.json()) as { id: string }).id;
  }
});
