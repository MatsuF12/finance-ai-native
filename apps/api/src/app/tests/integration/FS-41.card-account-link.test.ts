import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  callApi,
  cardPayload,
  createAccountFor,
  createTestApp,
  postCorrectionFor,
  USER_A,
  USER_B,
  type TestApp,
} from "@/app/tests/support/test-app.support";

describe("FS-41: a card links to one account, and the link moves its debt into that account's projection", () => {
  let testApp: TestApp;
  let accountId: string;
  let cardId: string;

  beforeEach(async () => {
    testApp = await createTestApp();
    accountId = await createAccountFor(testApp, USER_A, "Conta Caixa");
    cardId = await createCard();
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("adds the open card debt to the linked account's projected balance", async () => {
    await linkCard(cardId, accountId);
    await purchase(cardId, "-200.00");

    const account = await readAccount(accountId);

    expect(account.projected_balance).toBe("-200.00");
    expect(account.actual_balance).toBe("0.00");
  });

  it("removes the debt from the account when the card is unlinked", async () => {
    await linkCard(cardId, accountId);
    await purchase(cardId, "-200.00");

    await linkCard(cardId, null);

    expect((await readAccount(accountId)).projected_balance).toBe("0.00");
  });

  it("moves the debt to the new account when the card changes account", async () => {
    const otherAccountId = await createAccountFor(testApp, USER_A, "Conta Nubank");
    await linkCard(cardId, accountId);
    await purchase(cardId, "-200.00");

    await linkCard(cardId, otherAccountId);

    expect((await readAccount(accountId)).projected_balance).toBe("0.00");
    expect((await readAccount(otherAccountId)).projected_balance).toBe("-200.00");
  });

  it("accepts two cards that share one account", async () => {
    const secondCardId = await createCard();

    const first = await linkCard(cardId, accountId);
    const second = await linkCard(secondCardId, accountId);

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
  });

  it("FS-41 negative test: a card cannot store its source account as free text", async () => {
    const response = await callApi(testApp, USER_A, "PATCH", `/cards/${cardId}`, { account_id: "Caixa" });

    expect(response.status).toBe(400);
  });

  it("refuses an account that belongs to another user", async () => {
    const foreignAccountId = await createAccountFor(testApp, USER_B, "Conta de B");

    const response = await linkCard(cardId, foreignAccountId);

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "account-not-found" });
  });

  it("shows the linked account on the card, and 'Sem conta vinculada' once unlinked", async () => {
    await linkCard(cardId, accountId);
    const linked = await readCard();
    await linkCard(cardId, null);
    const unlinked = await readCard();

    expect(linked).toMatchObject({ account_id: accountId, account_label: null });
    expect(unlinked).toMatchObject({ account_id: null, account_label: "Sem conta vinculada" });
  });

  async function createCard(): Promise<string> {
    const response = await callApi(testApp, USER_A, "POST", "/cards", cardPayload({ closing_day: 3 }));
    return ((await response.json()) as { id: string }).id;
  }

  function linkCard(targetCardId: string, targetAccountId: string | null) {
    return callApi(testApp, USER_A, "PATCH", `/cards/${targetCardId}`, { account_id: targetAccountId });
  }

  async function purchase(targetCardId: string, amount: string) {
    const response = await postCorrectionFor(testApp, USER_A, {
      card_id: targetCardId,
      amount,
      purchase_date: "2026-12-01",
      competence_month: "2026-12-01",
      statement_period: "2026-11-04",
    });
    expect(response.status).toBe(201);
  }

  async function readAccount(id: string): Promise<{ actual_balance: string; projected_balance: string }> {
    return (await (await callApi(testApp, USER_A, "GET", `/accounts/${id}`)).json()) as {
      actual_balance: string;
      projected_balance: string;
    };
  }

  async function readCard(): Promise<Record<string, unknown>> {
    return (await (await callApi(testApp, USER_A, "GET", `/cards/${cardId}`)).json()) as Record<string, unknown>;
  }
});
