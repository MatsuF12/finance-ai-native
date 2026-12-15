import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  balanceOf,
  callApi,
  cardPayload,
  createAccountFor,
  createTestApp,
  postCorrectionFor,
  projectedBalanceOf,
  USER_A,
  type TestApp,
} from "@/app/tests/support/test-app.support";

// Today is 2026-12-10, closing day 3: the open cycle starts on 2026-12-04.
const TODAY = "2026-12-10";
const CLOSED_CYCLE = "2026-11-04";
const OPEN_CYCLE = "2026-12-04";
const LATER_CYCLE = "2027-01-04";

describe("FS-45: projected balance cut for linked cards", () => {
  let testApp: TestApp;
  let accountId: string;
  let cardId: string;

  beforeEach(async () => {
    testApp = await createTestApp({ today: TODAY });
    accountId = await createAccountFor(testApp, USER_A);
    cardId = await createCard(accountId);
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("includes the closed unpaid invoice and the open invoice of a linked card", async () => {
    await purchase("800.00", "2026-11-05", CLOSED_CYCLE);
    await purchase("300.00", "2026-12-05", OPEN_CYCLE);

    expect(await projectedBalanceOf(testApp, USER_A, accountId)).toBe("-1100.00");
  });

  it("FS-45 negative test: a purchase in a later cycle is excluded", async () => {
    await purchase("300.00", "2026-12-05", OPEN_CYCLE);

    await purchase("450.00", "2027-01-05", LATER_CYCLE);

    expect(await projectedBalanceOf(testApp, USER_A, accountId)).toBe("-300.00");
  });

  it("a paid invoice counts once: it leaves the card and enters the real balance", async () => {
    await purchase("800.00", "2026-11-05", CLOSED_CYCLE);
    await purchase("300.00", "2026-12-05", OPEN_CYCLE);

    const payment = await callApi(testApp, USER_A, "POST", `/cards/${cardId}/statements/${CLOSED_CYCLE}/payment`, {
      account_id: accountId,
      paid_at: "2026-12-10",
    });

    expect(payment.status).toBe(201);
    expect(await balanceOf(testApp, USER_A, accountId)).toBe("-800.00");
    expect(await projectedBalanceOf(testApp, USER_A, accountId)).toBe("-1100.00");
  });

  it("a payment from another account drops the paid invoice from the linked account's projection", async () => {
    const otherAccountId = await createAccountFor(testApp, USER_A, "Poupança");
    await purchase("800.00", "2026-11-05", CLOSED_CYCLE);
    await purchase("300.00", "2026-12-05", OPEN_CYCLE);

    const payment = await callApi(testApp, USER_A, "POST", `/cards/${cardId}/statements/${CLOSED_CYCLE}/payment`, {
      account_id: otherAccountId,
      paid_at: "2026-12-10",
    });

    expect(payment.status).toBe(201);
    expect(await balanceOf(testApp, USER_A, otherAccountId)).toBe("-800.00");
    expect(await projectedBalanceOf(testApp, USER_A, otherAccountId)).toBe("-800.00");
    expect(await projectedBalanceOf(testApp, USER_A, accountId)).toBe("-300.00");
  });

  it("FS-45 negative test: an installment of a later cycle is excluded, and an installment of this cycle is included", async () => {
    const response = await callApi(testApp, USER_A, "POST", "/installments", {
      description: "Notebook",
      card_id: cardId,
      total_amount: "-300.00",
      installment_count: 3,
      first_planned_date: "2026-12-05",
    });
    expect(response.status).toBe(201);

    expect(await projectedBalanceOf(testApp, USER_A, accountId)).toBe("-100.00");
  });

  it("a card counts only under its one linked account", async () => {
    const otherAccountId = await createAccountFor(testApp, USER_A, "Poupança");

    await purchase("300.00", "2026-12-05", OPEN_CYCLE);

    expect(await projectedBalanceOf(testApp, USER_A, accountId)).toBe("-300.00");
    expect(await projectedBalanceOf(testApp, USER_A, otherAccountId)).toBe("0.00");
  });

  it("an unlinked card stays out of every account projection", async () => {
    const unlinkedCard = await createCard(null);

    await postCorrectionFor(testApp, USER_A, {
      type: "normal",
      direction: "expense",
      amount: "500.00",
      card_id: unlinkedCard,
      statement_period: OPEN_CYCLE,
      purchase_date: "2026-12-05",
      competence_month: "2026-12-01",
    });

    expect(await projectedBalanceOf(testApp, USER_A, accountId)).toBe("0.00");
  });

  async function createCard(linkedAccountId: string | null): Promise<string> {
    const response = await callApi(
      testApp,
      USER_A,
      "POST",
      "/cards",
      cardPayload({ closing_day: 3, account_id: linkedAccountId }),
    );
    return ((await response.json()) as { id: string }).id;
  }

  async function purchase(amount: string, purchaseDate: string, statementPeriod: string): Promise<void> {
    const response = await postCorrectionFor(testApp, USER_A, {
      type: "normal",
      direction: "expense",
      amount,
      card_id: cardId,
      statement_period: statementPeriod,
      purchase_date: purchaseDate,
      competence_month: "2026-12-01",
    });
    expect(response.status).toBe(201);
  }
});
