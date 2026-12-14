import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  createAccountFor,
  createTestApp,
  dashboardFor,
  postCorrectionFor,
  USER_A,
  USER_B,
  type TestApp,
} from "@/app/tests/support/test-app.support";

const MONTH = "2026-11-01";

describe("FS-07: dashboard recalculated from signed transactions", () => {
  let testApp: TestApp;
  let accountId: string;

  beforeEach(async () => {
    testApp = await createTestApp();
    accountId = await createAccountFor(testApp, USER_A);
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("drops the remaining amount by the value of a saved expense", async () => {
    await postCorrectionFor(testApp, USER_A, { amount: "5000.00", account_id: accountId });
    const before = await dashboardFor(testApp, USER_A, MONTH);

    await postCorrectionFor(testApp, USER_A, { amount: "-42.50", account_id: accountId });
    const after = await dashboardFor(testApp, USER_A, MONTH);

    expect(before.spend_left).toBe("5000.00");
    expect(after.spend_left).toBe("4957.50");
  });

  it("raises the remaining amount by the value of a saved income", async () => {
    await postCorrectionFor(testApp, USER_A, { amount: "-42.50", account_id: accountId });
    await postCorrectionFor(testApp, USER_A, { amount: "300.00", account_id: accountId });

    const dashboard = await dashboardFor(testApp, USER_A, MONTH);

    expect(dashboard.spend_left).toBe("257.50");
  });

  it("FS-07 negative test: a saved transaction is present on the dashboard after reload", async () => {
    const saved = (await (
      await postCorrectionFor(testApp, USER_A, { amount: "-10.00", account_id: accountId })
    ).json()) as {
      id: string;
    };

    const dashboard = await dashboardFor(testApp, USER_A, MONTH);

    expect(dashboard.transactions.map((transaction) => transaction.id)).toContain(saved.id);
  });

  it("keeps another user's transactions out of the dashboard", async () => {
    await postCorrectionFor(testApp, USER_A, { amount: "-99.00", account_id: accountId });
    const accountOfB = await createAccountFor(testApp, USER_B);
    await postCorrectionFor(testApp, USER_B, { amount: "-1.00", account_id: accountOfB });

    const dashboard = await dashboardFor(testApp, USER_B, MONTH);

    expect(dashboard.month_total).toBe("-1.00");
    expect(dashboard.transactions).toHaveLength(1);
  });
});
