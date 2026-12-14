import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  callApi,
  cardPayload,
  countRows,
  createAccountFor,
  createTestApp,
  dashboardFor,
  postCorrectionFor,
  USER_A,
  USER_B,
  type TestApp,
} from "@/app/tests/support/test-app.support";

describe("FS-29: card cycle independent from the financial month", () => {
  let testApp: TestApp;
  let cardId: string;

  beforeEach(async () => {
    testApp = await createTestApp();
    const card = (await (await callApi(testApp, USER_A, "POST", "/cards", cardPayload({ closing_day: 3 }))).json()) as {
      id: string;
    };
    cardId = card.id;
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("FS-29 negative test: a purchase after the closing day goes to the next statement, and the financial month stays", async () => {
    const response = await postCorrectionFor(testApp, USER_A, {
      card_id: cardId,
      purchase_date: "2026-12-05",
      competence_month: "2026-12-01",
      statement_period: "2026-12-04",
    });

    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({ statement_period: "2026-12-04", competence_month: "2026-12-01" });
  });

  it("rejects a purchase filed under the statement that already closed, and writes no row", async () => {
    const response = await postCorrectionFor(testApp, USER_A, {
      card_id: cardId,
      purchase_date: "2026-12-05",
      competence_month: "2026-12-01",
      statement_period: "2026-11-04",
    });

    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({ error: "statement-period-mismatch" });
    expect(await countRows(testApp, '"transaction"')).toBe(0);
  });

  it("keeps a purchase on the closing day in the statement that closes that day", async () => {
    const response = await postCorrectionFor(testApp, USER_A, {
      card_id: cardId,
      purchase_date: "2026-12-03",
      competence_month: "2026-12-01",
      statement_period: "2026-11-04",
    });

    expect(response.status).toBe(201);
  });

  it("clamps a closing day of 31 to the last day of a short month", async () => {
    const cardOn31 = (await (
      await callApi(testApp, USER_A, "POST", "/cards", cardPayload({ name: "Dia 31", closing_day: 31 }))
    ).json()) as {
      id: string;
    };

    const onLastDay = await postCorrectionFor(testApp, USER_A, {
      card_id: cardOn31.id,
      purchase_date: "2027-02-28",
      competence_month: "2027-02-01",
      statement_period: "2027-02-01",
    });
    const firstOfMarch = await postCorrectionFor(testApp, USER_A, {
      card_id: cardOn31.id,
      purchase_date: "2027-03-01",
      competence_month: "2027-03-01",
      statement_period: "2027-03-01",
    });

    expect(onLastDay.status).toBe(201);
    expect(firstOfMarch.status).toBe(201);
  });

  it("counts two incomes in the same financial month even when they arrive on different days", async () => {
    const accountId = await createAccountFor(testApp, USER_A);
    await postCorrectionFor(testApp, USER_A, {
      amount: "3000.00",
      purchase_date: "2026-12-05",
      competence_month: "2026-12-01",
      account_id: accountId,
    });
    await postCorrectionFor(testApp, USER_A, {
      amount: "2000.00",
      purchase_date: "2026-12-20",
      competence_month: "2026-12-01",
      account_id: accountId,
    });

    const dashboard = await dashboardFor(testApp, USER_A, "2026-12-01");

    expect(dashboard.month_total).toBe("5000.00");
  });
  it("posts the outflow of a statement paid on day 12 on day 12, in the financial month of the payment", async () => {
    const accountId = await createAccountFor(testApp, USER_A);
    await purchaseOnCard();

    const payment = await payStatement(accountId, "2027-01-12");

    expect(payment.status).toBe(201);
    expect(await payment.json()).toMatchObject({
      type: "statement_payment",
      amount: "-200.00",
      purchase_date: "2027-01-12",
      competence_month: "2027-01-01",
    });
  });

  it("FS-29 negative test: a purchase counts once, the statement payment adds no second spend", async () => {
    const accountId = await createAccountFor(testApp, USER_A);
    await purchaseOnCard();
    const before = await dashboardFor(testApp, USER_A, "2026-12-01");

    await payStatement(accountId, "2027-01-12");
    const december = await dashboardFor(testApp, USER_A, "2026-12-01");
    const january = await dashboardFor(testApp, USER_A, "2027-01-01");

    expect(before.spend_left).toBe("-200.00");
    expect(december.spend_left).toBe("-200.00");
    expect(january.month_total).toBe("0.00");
    expect(january.transactions.map((transaction) => transaction.type)).toEqual(["statement_payment"]);
  });

  it("answers 409 when the same statement is paid twice, and writes no second payment", async () => {
    const accountId = await createAccountFor(testApp, USER_A);
    await purchaseOnCard();
    await payStatement(accountId, "2027-01-12");

    const second = await payStatement(accountId, "2027-01-13");

    expect(second.status).toBe(409);
    expect(await countRows(testApp, '"transaction"')).toBe(2);
  });

  it("answers 422 when the statement cycle has nothing to pay", async () => {
    const accountId = await createAccountFor(testApp, USER_A);

    const response = await payStatement(accountId, "2027-01-12");

    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({ error: "nothing-to-pay" });
  });

  // A card purchase of R$ 200,00 on day 5: it falls in the statement that closes on day 3 of January.
  async function purchaseOnCard(): Promise<void> {
    const response = await postCorrectionFor(testApp, USER_A, {
      type: "normal",
      direction: "expense",
      amount: "200.00",
      card_id: cardId,
      purchase_date: "2026-12-05",
      competence_month: "2026-12-01",
      statement_period: "2026-12-04",
    });
    expect(response.status).toBe(201);
  }

  it("answers 404 when another user pays a statement on this card, and writes no payment", async () => {
    const accountB = await createAccountFor(testApp, USER_B);
    await purchaseOnCard();

    const response = await callApi(testApp, USER_B, "POST", `/cards/${cardId}/statements/2026-12-04/payment`, {
      account_id: accountB,
      paid_at: "2027-01-12",
    });

    expect(response.status).toBe(404);
    expect(await countRows(testApp, '"transaction"')).toBe(1);
  });

  it("keeps the payment out when the statement row cannot be written", async () => {
    const accountId = await createAccountFor(testApp, USER_A);
    await purchaseOnCard();
    await testApp.db.exec(`CREATE FUNCTION refuse_statement() RETURNS trigger AS $$
      BEGIN RAISE EXCEPTION 'statement write refused'; END; $$ LANGUAGE plpgsql;
      CREATE TRIGGER refuse_statement BEFORE INSERT ON statement FOR EACH ROW EXECUTE FUNCTION refuse_statement();`);

    const response = await payStatement(accountId, "2027-01-12");

    expect(response.status).toBe(500);
    expect(await countRows(testApp, '"transaction"')).toBe(1);
  });

  function payStatement(accountId: string, paidAt: string) {
    return callApi(testApp, USER_A, "POST", `/cards/${cardId}/statements/2026-12-04/payment`, {
      account_id: accountId,
      paid_at: paidAt,
    });
  }
});
