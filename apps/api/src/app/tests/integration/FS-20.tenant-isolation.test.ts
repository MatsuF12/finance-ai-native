import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  callApi,
  cardPayload,
  correctionPayload,
  countRows,
  createTestApp,
  signToken,
  type TestApp,
} from "@/app/tests/support/test-app.support";
import { stageAndConfirm } from "@/app/tests/support/statement-pdf.support";

const USER_A = "11111111-1111-4111-8111-111111111111";
const USER_B = "22222222-2222-4222-8222-222222222222";
const UNKNOWN_ACCOUNT_ID = "99999999-9999-4999-8999-999999999999";
const PROTECTED_ROUTES: [string, string][] = [
  ["GET", "/accounts"],
  ["POST", "/accounts"],
  ["GET", `/accounts/${UNKNOWN_ACCOUNT_ID}`],
  ["GET", "/cards"],
  ["POST", "/cards"],
  ["GET", `/cards/${UNKNOWN_ACCOUNT_ID}`],
  ["GET", "/transactions?competence_month=2026-11-01"],
  ["POST", "/transactions"],
  ["GET", `/transactions/${UNKNOWN_ACCOUNT_ID}`],
  ["POST", "/imports"],
  ["POST", "/imports/batch/confirm"],
  ["GET", `/imports/${UNKNOWN_ACCOUNT_ID}`],
];

describe("FS-20: multi-tenant auth from day one", () => {
  let testApp: TestApp;

  beforeEach(async () => {
    testApp = await createTestApp();
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it.each(PROTECTED_ROUTES)("FS-20 negative test: %s %s without token answers 401", async (method, path) => {
    const response = await request(testApp, method, path);

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "unauthorized" });
  });

  it("FS-20 negative test: forged, expired and malformed tokens answer 401 on every /accounts route", async () => {
    const forged = await signToken(USER_A, "a@example.com", {
      hmacSecret: "another-secret-with-more-than-32-chars",
    });
    const expired = await signToken(USER_A, "a@example.com", { expiresInSeconds: -60 });

    for (const token of [forged, expired, "not-a-jwt"]) {
      for (const [method, path] of PROTECTED_ROUTES) {
        const response = await request(testApp, method, path, token);

        expect(response.status).toBe(401);
      }
    }
  });

  it("FS-20 negative test: an HS256 token signed with the former shared secret answers 401", async () => {
    const token = await signToken(USER_A, "a@example.com", {
      hmacSecret: "test-only-secret-with-more-than-32-characters",
    });

    const response = await request(testApp, "GET", "/accounts", token);

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "unauthorized" });
  });

  it("FS-20 negative test: a valid signature with wrong aud answers 401 on every /accounts route", async () => {
    const token = await signToken(USER_A, "a@example.com", { audience: "anon" });

    for (const [method, path] of PROTECTED_ROUTES) {
      const response = await request(testApp, method, path, token);

      expect(response.status).toBe(401);
    }
  });

  it("FS-20 negative test: a valid signature without exp answers 401 on every /accounts route", async () => {
    const token = await signToken(USER_A, "a@example.com", { expiresInSeconds: null });

    for (const [method, path] of PROTECTED_ROUTES) {
      const response = await request(testApp, method, path, token);

      expect(response.status).toBe(401);
    }
  });

  it("FS-20 negative test: user B GET /accounts/:idOfA answers 404, not the record", async () => {
    const accountA = await createAccount(testApp, USER_A, "Account A");

    const response = await request(testApp, "GET", `/accounts/${accountA.id}`, await tokenFor(USER_B));

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "account-not-found" });
  });

  it("FS-20 negative test: user B GET /cards/:idOfA and GET /transactions/:idOfA answer 404", async () => {
    const accountA = await createAccount(testApp, USER_A, "Account A");
    const cardA = (await (await callApi(testApp, USER_A, "POST", "/cards", cardPayload())).json()) as { id: string };
    const transactionA = (await (
      await callApi(testApp, USER_A, "POST", "/transactions", correctionPayload({ account_id: accountA.id }))
    ).json()) as { id: string };

    const card = await callApi(testApp, USER_B, "GET", `/cards/${cardA.id}`);
    const transaction = await callApi(testApp, USER_B, "GET", `/transactions/${transactionA.id}`);

    expect(card.status).toBe(404);
    expect(await card.json()).toEqual({ error: "card-not-found" });
    expect(transaction.status).toBe(404);
    expect(await transaction.json()).toEqual({ error: "transaction-not-found" });
  });

  it("FS-20 negative test: user B POST /transactions with A's account_id or card_id answers 404 and writes no row", async () => {
    const accountA = await createAccount(testApp, USER_A, "Account A");
    const cardA = (await (await callApi(testApp, USER_A, "POST", "/cards", cardPayload())).json()) as { id: string };

    const withAccount = await callApi(
      testApp,
      USER_B,
      "POST",
      "/transactions",
      correctionPayload({ account_id: accountA.id }),
    );
    const withCard = await callApi(
      testApp,
      USER_B,
      "POST",
      "/transactions",
      correctionPayload({ card_id: cardA.id, account_id: null, statement_period: "2026-11-04" }),
    );

    expect(withAccount.status).toBe(404);
    expect(await withAccount.json()).toEqual({ error: "account-not-found" });
    expect(withCard.status).toBe(404);
    expect(await withCard.json()).toEqual({ error: "card-not-found" });
    expect(await countRows(testApp, '"transaction"')).toBe(0);
  });

  it("FS-20 negative test: user B cannot read, review, categorize or complete A's PDF import (404)", async () => {
    const imported = await stageAndConfirm(testApp, USER_A, [
      "05/11/2026 PADARIA CENTRAL -42,50",
      "Total da fatura -42,50",
    ]);
    const lineId = imported.lines[0]?.id ?? "";

    const read = await callApi(testApp, USER_B, "GET", `/imports/${imported.id}`);
    const review = await callApi(testApp, USER_B, "POST", `/imports/${imported.id}/lines/${lineId}/review`);
    const category = await callApi(testApp, USER_B, "PUT", `/imports/${imported.id}/lines/${lineId}/category`, {
      category: "food",
    });
    const complete = await callApi(testApp, USER_B, "POST", `/imports/${imported.id}/complete`);

    expect([read.status, review.status, category.status, complete.status]).toEqual([404, 404, 404, 404]);
    expect(await read.json()).toEqual({ error: "import-not-found" });
  });

  it("FS-20: user B's month list does not contain A's transactions", async () => {
    const accountA = await createAccount(testApp, USER_A, "Account A");
    await callApi(testApp, USER_A, "POST", "/transactions", correctionPayload({ account_id: accountA.id }));

    const response = await callApi(testApp, USER_B, "GET", "/transactions?competence_month=2026-11-01");

    expect(await response.json()).toMatchObject({ total: "0.00", transactions: [] });
  });

  it("FS-20: user B list does not contain A's accounts", async () => {
    await createAccount(testApp, USER_A, "Account A1");
    await createAccount(testApp, USER_A, "Account A2");
    await createAccount(testApp, USER_B, "Account B1");

    const response = await request(testApp, "GET", "/accounts", await tokenFor(USER_B));
    const accounts = (await response.json()) as { name: string }[];
    const names = accounts.map((account) => account.name);

    expect(response.status).toBe(200);
    expect(names).toEqual(["Account B1"]);
  });

  it("FS-20: user A sees own accounts by list and by id", async () => {
    const accountA = await createAccount(testApp, USER_A, "Account A1");
    await createAccount(testApp, USER_A, "Account A2");

    const list = await request(testApp, "GET", "/accounts", await tokenFor(USER_A));
    const byId = await request(testApp, "GET", `/accounts/${accountA.id}`, await tokenFor(USER_A));

    expect(await list.json()).toHaveLength(2);
    expect(byId.status).toBe(200);
    expect(await byId.json()).toMatchObject({
      id: accountA.id,
      name: "Account A1",
      actual_balance: "0.00",
    });
  });

  it("FS-20: the first authenticated request creates the user row", async () => {
    await request(testApp, "GET", "/accounts", await tokenFor(USER_A));

    const rows = await testApp.db.query('SELECT email FROM "user" WHERE id = $1', [USER_A]);

    expect(rows).toEqual([{ email: "a@example.com" }]);
  });
});

function tokenFor(userId: string): Promise<string> {
  return signToken(userId, userId === USER_A ? "a@example.com" : "b@example.com");
}

async function request(testApp: TestApp, method: string, path: string, token?: string) {
  return testApp.app.request(path, {
    method,
    headers: token === undefined ? {} : { Authorization: `Bearer ${token}` },
  });
}

async function createAccount(testApp: TestApp, userId: string, name: string) {
  const response = await testApp.app.request("/accounts", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${await tokenFor(userId)}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ name }),
  });
  return (await response.json()) as { id: string };
}
