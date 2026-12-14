import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  callApi,
  correctionPayload,
  countRows,
  createAccountFor,
  createTestApp,
  USER_A,
  type TestApp,
} from "@/app/tests/support/test-app.support";

describe("FS-25: competence_month is the first day of the month", () => {
  let testApp: TestApp;
  let accountId: string;

  beforeEach(async () => {
    testApp = await createTestApp();
    accountId = await createAccountFor(testApp, USER_A);
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("FS-25 negative test: a competence_month on day 5 is rejected and writes no row", async () => {
    const response = await postCorrection({ competence_month: "2026-12-05" });

    expect(response.status).toBe(400);
    expect(await countRows(testApp, '"transaction"')).toBe(0);
  });

  it("accepts the first day of the month and lists it under that month", async () => {
    const response = await postCorrection({ competence_month: "2026-12-01" });
    const list = await callApi(testApp, USER_A, "GET", "/transactions?competence_month=2026-12-01");

    expect(response.status).toBe(201);
    expect(await list.json()).toMatchObject({
      competence_month: "2026-12-01",
      transactions: [{ competence_month: "2026-12-01" }],
    });
  });

  it("FS-25 negative test: listing by a competence_month that is not the first day answers 400", async () => {
    const response = await callApi(testApp, USER_A, "GET", "/transactions?competence_month=2026-12-05");

    expect(response.status).toBe(400);
  });

  function postCorrection(overrides: Record<string, unknown>) {
    return callApi(
      testApp,
      USER_A,
      "POST",
      "/transactions",
      correctionPayload({ account_id: accountId, ...overrides }),
    );
  }
});
