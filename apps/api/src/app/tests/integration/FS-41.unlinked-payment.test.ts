import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  balanceOf,
  callApi,
  cardPayload,
  countRows,
  createAccountFor,
  createTestApp,
  postCorrectionFor,
  USER_A,
  USER_B,
  type TestApp,
} from "@/app/tests/support/test-app.support";

describe("FS-41: payment of a card without a linked account", () => {
  let testApp: TestApp;
  let cardId: string;

  beforeEach(async () => {
    testApp = await createTestApp();
    cardId = ((await (await callApi(testApp, USER_A, "POST", "/cards", cardPayload())).json()) as { id: string }).id;
    const purchase = await postCorrectionFor(testApp, USER_A, {
      type: "normal",
      direction: "expense",
      amount: "200.00",
      card_id: cardId,
      statement_period: "2026-12-04",
      purchase_date: "2026-12-05",
      competence_month: "2026-12-01",
    });
    expect(purchase.status).toBe(201);
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("the card shows that it has no linked account", async () => {
    const card = await (await callApi(testApp, USER_A, "GET", `/cards/${cardId}`)).json();

    expect(card).toMatchObject({ account_id: null, account_label: "Sem conta vinculada" });
  });

  it("FS-41 negative test: a payment with no account is accepted, marked unlinked, and moves no account balance", async () => {
    const checking = await createAccountFor(testApp, USER_A);

    const response = await callApi(testApp, USER_A, "POST", `/cards/${cardId}/statements/2026-12-04/payment`, {
      paid_at: "2027-01-12",
    });

    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({
      type: "statement_payment",
      amount: "-200.00",
      account_id: null,
      account_label: "Sem conta vinculada",
    });
    expect(await balanceOf(testApp, USER_A, checking)).toBe("0.00");
    expect(await countRows(testApp, '"transaction"')).toBe(2);
    expect(await countRows(testApp, "statement")).toBe(1);
  });

  it("answers 404 when another user pays a statement on this card without an account", async () => {
    const response = await callApi(testApp, USER_B, "POST", `/cards/${cardId}/statements/2026-12-04/payment`, {
      paid_at: "2027-01-12",
    });

    expect(response.status).toBe(404);
    expect(await countRows(testApp, '"transaction"')).toBe(1);
  });
});
