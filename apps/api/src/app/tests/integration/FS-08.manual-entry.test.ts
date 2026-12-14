import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  callApi,
  correctionPayload,
  createAccountFor,
  createTestApp,
  dashboardFor,
  USER_A,
  type TestApp,
} from "@/app/tests/support/test-app.support";

const MONTH = "2026-11-01";

describe("FS-08: manual UI entry as the primary input", () => {
  let testApp: TestApp;
  let accountId: string;

  beforeEach(async () => {
    testApp = await createTestApp();
    accountId = await createAccountFor(testApp, USER_A);
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("saves a manual transaction in one request, with no assistant round trip", async () => {
    const response = await callApi(
      testApp,
      USER_A,
      "POST",
      "/transactions",
      correctionPayload({ amount: "-60.00", account_id: accountId, category: "food" }),
    );

    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({ origin: "MANUAL", category: "food", amount: "-60.00" });
  });

  it("FS-08 negative test: a manual entry appears in the dashboard after it is saved", async () => {
    const response = await callApi(
      testApp,
      USER_A,
      "POST",
      "/transactions",
      correctionPayload({ amount: "-60.00", account_id: accountId }),
    );
    const saved = (await response.json()) as { id: string };

    const dashboard = await dashboardFor(testApp, USER_A, MONTH);

    expect(dashboard.transactions.map((transaction) => transaction.id)).toContain(saved.id);
    expect(dashboard.month_total).toBe("-60.00");
  });
});
