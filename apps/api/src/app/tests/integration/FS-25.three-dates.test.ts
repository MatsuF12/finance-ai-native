import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  callApi,
  cardPayload,
  correctionPayload,
  countRows,
  createAccountFor,
  createTestApp,
  USER_A,
  type TestApp,
} from "@/app/tests/support/test-app.support";

describe("FS-25: three distinct date fields per transaction", () => {
  let testApp: TestApp;

  beforeEach(async () => {
    testApp = await createTestApp();
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("stores purchase date, competence month and statement period separately", async () => {
    const card = await createCard();

    const response = await postCorrection({
      card_id: card.id,
      purchase_date: "2026-12-05",
      competence_month: "2026-12-01",
      statement_period: "2026-12-04",
    });

    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({
      purchase_date: "2026-12-05",
      competence_month: "2026-12-01",
      statement_period: "2026-12-04",
    });
  });

  it("keeps the statement period apart from the purchase date for a purchase after the closing day", async () => {
    const card = await createCard();

    const body = (await (
      await postCorrection({
        card_id: card.id,
        purchase_date: "2026-12-05",
        competence_month: "2026-12-01",
        statement_period: "2026-12-04",
      })
    ).json()) as { purchase_date: string; statement_period: string };

    expect(body.statement_period).not.toBe(body.purchase_date);
  });

  it("FS-25 negative test: a payload missing competence_month is rejected and writes no row", async () => {
    const accountId = await createAccountFor(testApp, USER_A);

    const response = await callApi(testApp, USER_A, "POST", "/transactions", {
      type: "correction",
      description: "Ajuste",
      amount: "100.00",
      purchase_date: "2026-11-05",
      account_id: accountId,
    });

    expect(response.status).toBe(400);
    expect(await countRows(testApp, '"transaction"')).toBe(0);
  });

  it("FS-25 negative test: a card purchase without its statement period is rejected", async () => {
    const card = await createCard();

    const response = await postCorrection({
      card_id: card.id,
      purchase_date: "2026-12-05",
      competence_month: "2026-12-01",
    });

    expect(response.status).toBe(400);
    expect(await countRows(testApp, '"transaction"')).toBe(0);
  });

  async function createCard() {
    const response = await callApi(testApp, USER_A, "POST", "/cards", cardPayload({ closing_day: 3 }));
    return (await response.json()) as { id: string };
  }

  function postCorrection(payload: Record<string, unknown>) {
    return callApi(testApp, USER_A, "POST", "/transactions", correctionPayload(payload));
  }
});
