import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  callApi,
  cardPayload,
  createTestApp,
  postCorrectionFor,
  USER_A,
  USER_B,
  type TestApp,
} from "@/app/tests/support/test-app.support";

interface StatementJson {
  period_start: string;
  closing_date: string;
  due_date: string;
  status: "open" | "closed" | "paid";
  type: "calculated" | "imported";
  purchases_total: string;
  purchase_count: number;
  imported_total: string | null;
  difference: string | null;
  paid_at: string | null;
  paid_amount: string | null;
  payable: boolean;
}

describe("FS-29: statement cycles of a card, including other months", () => {
  let testApp: TestApp;
  let cardId: string;

  beforeEach(async () => {
    testApp = await createTestApp();
    cardId = await createCard();
    await purchase("2026-10-20", "-100.00", "2026-10-04");
    await purchase("2026-11-05", "-50.00", "2026-11-04");
    await purchase("2026-11-20", "-25.00", "2026-11-04");
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("lists every cycle newest first, with its closing date, due date and status", async () => {
    const statements = await listStatements();

    expect(statements.map((statement) => statement.period_start)).toEqual(["2026-11-04", "2026-10-04"]);
    expect(statements[0]).toMatchObject({
      closing_date: "2026-12-03",
      status: "open",
      purchases_total: "-75.00",
      purchase_count: 2,
      payable: false,
    });
    expect(statements[1]).toMatchObject({
      closing_date: "2026-11-03",
      due_date: "2026-11-10",
      status: "closed",
      purchases_total: "-100.00",
      payable: true,
    });
  });

  it("FS-29 negative test: a purchase on the 5th with closing on the 3rd is not in the statement that closes on the 3rd", async () => {
    const statements = await listStatements();
    const october = statements.find((statement) => statement.period_start === "2026-10-04");

    expect(october?.closing_date).toBe("2026-11-03");
    expect(statements.find((statement) => statement.period_start === "2026-11-04")?.purchase_count).toBe(2);
  });

  it("shows the open cycle even before it has a purchase", async () => {
    testApp.clock.set("2026-12-04");

    const statements = await listStatements();

    expect(statements[0]).toMatchObject({ period_start: "2026-12-04", status: "open", purchase_count: 0 });
  });

  it("marks a cycle paid once its statement is paid, and a second payment is refused", async () => {
    testApp.clock.set("2026-12-01");
    const payment = await callApi(testApp, USER_A, "POST", `/cards/${cardId}/statements/2026-10-04/payment`, {
      paid_at: "2026-11-10",
    });
    const second = await callApi(testApp, USER_A, "POST", `/cards/${cardId}/statements/2026-10-04/payment`, {
      paid_at: "2026-11-10",
    });
    const october = (await listStatements()).find((statement) => statement.period_start === "2026-10-04");

    expect(payment.status).toBe(201);
    expect(second.status).toBe(409);
    expect(october).toMatchObject({ status: "paid", paid_at: "2026-11-10", paid_amount: "-100.00", payable: false });
  });

  it("returns the purchases of one cycle with the cycle status", async () => {
    const response = await callApi(testApp, USER_A, "GET", `/cards/${cardId}/statements/2026-11-04`);
    const body = (await response.json()) as { status: string; purchases: { amount: string }[] };

    expect(response.status).toBe(200);
    expect(body.status).toBe("open");
    expect(body.purchases.map((purchase) => purchase.amount)).toEqual(["-50.00", "-25.00"]);
  });

  it("answers 404 for a cycle with no purchases, and hides another user's card", async () => {
    const missingCycle = await callApi(testApp, USER_A, "GET", `/cards/${cardId}/statements/2026-07-04`);
    const otherUser = await callApi(testApp, USER_B, "GET", `/cards/${cardId}/statements`);

    expect(missingCycle.status).toBe(404);
    expect(await missingCycle.json()).toEqual({ error: "statement-not-found" });
    expect(otherUser.status).toBe(404);
  });

  it("reports the imported total and its difference when a confirmed import covers the cycle", async () => {
    await testApp.db.query(
      `INSERT INTO pdf_import (user_id, card_id, file_hash, r2_key, period_start, statement_total, status)
       VALUES ($1, $2, 'hash-oct', 'r2/oct.pdf', '2026-10-04', -90.00, 'confirmed')`,
      [USER_A, cardId],
    );

    const october = (await listStatements()).find((statement) => statement.period_start === "2026-10-04");

    expect(october).toMatchObject({ type: "imported", imported_total: "-90.00", difference: "10.00" });
  });

  async function createCard(): Promise<string> {
    const response = await callApi(testApp, USER_A, "POST", "/cards", cardPayload({ closing_day: 3, due_day: 10 }));
    return ((await response.json()) as { id: string }).id;
  }

  async function purchase(purchaseDate: string, amount: string, statementPeriod: string) {
    const response = await postCorrectionFor(testApp, USER_A, {
      card_id: cardId,
      amount,
      purchase_date: purchaseDate,
      competence_month: `${purchaseDate.slice(0, 7)}-01`,
      statement_period: statementPeriod,
    });
    expect(response.status).toBe(201);
  }

  async function listStatements(): Promise<StatementJson[]> {
    const response = await callApi(testApp, USER_A, "GET", `/cards/${cardId}/statements`);
    return (await response.json()) as StatementJson[];
  }
});
