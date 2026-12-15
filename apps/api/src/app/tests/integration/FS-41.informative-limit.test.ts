import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  callApi,
  cardPayload,
  countRows,
  createTestApp,
  postCorrectionFor,
  USER_A,
  type TestApp,
} from "@/app/tests/support/test-app.support";

describe("FS-41: card limits are informative only", () => {
  let testApp: TestApp;

  beforeEach(async () => {
    testApp = await createTestApp();
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("the card response labels its limits as informative", async () => {
    const response = await callApi(testApp, USER_A, "POST", "/cards", cardPayload({ configured_limit: "1000.00" }));

    expect(await response.json()).toMatchObject({
      limits: { informative: true, label: "Limite informativo", configured_limit: "1000.00" },
    });
  });

  it("FS-41 negative test: a purchase above both limits is saved with no block", async () => {
    const card = (await (
      await callApi(
        testApp,
        USER_A,
        "POST",
        "/cards",
        cardPayload({ actual_limit: "800.00", configured_limit: "1000.00" }),
      )
    ).json()) as { id: string };

    const response = await postCorrectionFor(testApp, USER_A, {
      type: "normal",
      direction: "expense",
      amount: "1500.00",
      card_id: card.id,
      statement_period: "2026-11-04",
      purchase_date: "2026-11-05",
      competence_month: "2026-12-01",
    });

    expect(response.status).toBe(201);
    expect(await countRows(testApp, '"transaction"')).toBe(1);
  });
});
