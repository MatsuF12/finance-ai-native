import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  callApi,
  createAccountFor,
  createTestApp,
  postCorrectionFor,
  USER_A,
  type TestApp,
} from "@/app/tests/support/test-app.support";

describe("FS-06: a manual correction adds a signed entry and leaves the earlier one as posted", () => {
  let testApp: TestApp;
  let accountId: string;

  beforeEach(async () => {
    testApp = await createTestApp({ today: "2026-12-05" });
    accountId = await createAccountFor(testApp, USER_A);
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("a negative correction lowers the account balance and the earlier entry keeps its amount", async () => {
    const original = await postCorrectionFor(testApp, USER_A, {
      amount: "-100.00",
      account_id: accountId,
      purchase_date: "2026-12-02",
    });
    const originalId = ((await original.json()) as { id: string }).id;

    await postCorrectionFor(testApp, USER_A, {
      amount: "-30.00",
      account_id: accountId,
      purchase_date: "2026-12-03",
      description: "Correção de saldo",
    });

    const stored = (await (await callApi(testApp, USER_A, "GET", `/transactions/${originalId}`)).json()) as {
      amount: string;
    };
    const account = (await (await callApi(testApp, USER_A, "GET", `/accounts/${accountId}`)).json()) as {
      actual_balance: string;
    };

    expect(stored.amount).toBe("-100.00");
    expect(account.actual_balance).toBe("-130.00");
  });

  it("FS-06 negative test: a zero correction is refused and posts nothing", async () => {
    const response = await postCorrectionFor(testApp, USER_A, {
      amount: "0.00",
      account_id: accountId,
      purchase_date: "2026-12-02",
    });
    const [count] = await testApp.db.query(`SELECT count(*)::int AS n FROM "transaction"`);

    expect(response.status).toBe(400);
    expect(Number(count?.n)).toBe(0);
  });
});
