import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  callApi,
  correctionPayload,
  createAccountFor,
  createTestApp,
  USER_A,
  type TestApp,
} from "@/app/tests/support/test-app.support";

describe("FS-06: correction transaction type", () => {
  let testApp: TestApp;
  let accountId: string;

  beforeEach(async () => {
    testApp = await createTestApp();
    accountId = await createAccountFor(testApp, USER_A);
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("changes the month total by the signed amount of each correction", async () => {
    await postCorrection({ amount: "-42.50", account_id: accountId });
    await postCorrection({ amount: "100.00", account_id: accountId });

    const month = await monthTotal("2026-11-01");

    expect(month.total).toBe("57.50");
  });

  it("includes a correction dated in a past period in that period's totals only", async () => {
    await postCorrection({
      amount: "-300.00",
      purchase_date: "2026-08-15",
      competence_month: "2026-08-01",
      account_id: accountId,
    });

    const august = await monthTotal("2026-08-01");
    const november = await monthTotal("2026-11-01");

    expect(august.total).toBe("-300.00");
    expect(august.transactions).toHaveLength(1);
    expect(november.total).toBe("0.00");
  });

  it("FS-06 negative test: a saved correction is included in its month total", async () => {
    await postCorrection({ amount: "-80.00", account_id: accountId });

    const month = await monthTotal("2026-11-01");

    expect(month.transactions).toHaveLength(1);
    expect(month.total).toBe("-80.00");
  });

  async function postCorrection(overrides: Record<string, unknown>) {
    const response = await callApi(testApp, USER_A, "POST", "/transactions", correctionPayload(overrides));
    expect(response.status).toBe(201);
  }

  async function monthTotal(competenceMonth: string) {
    const response = await callApi(testApp, USER_A, "GET", `/transactions?competence_month=${competenceMonth}`);
    return (await response.json()) as { total: string; transactions: unknown[] };
  }
});
