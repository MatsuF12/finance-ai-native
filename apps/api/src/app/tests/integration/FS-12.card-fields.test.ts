import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  callApi,
  cardPayload,
  correctionPayload,
  createTestApp,
  USER_A,
  type TestApp,
} from "@/app/tests/support/test-app.support";

describe("FS-12: credit card field set", () => {
  let testApp: TestApp;

  beforeEach(async () => {
    testApp = await createTestApp();
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("saves a card with a real limit and no configured limit, without any spending cap", async () => {
    const response = await callApi(testApp, USER_A, "POST", "/cards", cardPayload({ actual_limit: "5000.00" }));

    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({
      limits: { informative: true, actual_limit: "5000.00", configured_limit: null },
    });
  });

  it("stores brand, due day and payment day", async () => {
    const response = await callApi(
      testApp,
      USER_A,
      "POST",
      "/cards",
      cardPayload({ brand: "Mastercard", due_day: 12, payment_day: 15 }),
    );

    expect(await response.json()).toMatchObject({ brand: "Mastercard", due_day: 12, payment_day: 15 });
  });

  it("FS-12 negative test: a configured limit does not block a purchase above it", async () => {
    const card = (await (
      await callApi(testApp, USER_A, "POST", "/cards", cardPayload({ configured_limit: "1000.00" }))
    ).json()) as { id: string };

    const response = await callApi(
      testApp,
      USER_A,
      "POST",
      "/transactions",
      correctionPayload({ amount: "-1500.00", card_id: card.id, statement_period: "2026-11-04" }),
    );

    expect(response.status).toBe(201);
  });
});
