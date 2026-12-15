import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  balanceOf,
  callApi,
  countRows,
  createAccountFor,
  createTestApp,
  listTransfersFor,
  monthTransactionsFor,
  postTransferLeg,
  runTransferPairing,
  transferLegInput,
  USER_A,
  USER_B,
  type TestApp,
} from "@/app/tests/support/test-app.support";

const MONTH = "2026-11-01";

describe("FS-43: internal and external transfer flag", () => {
  let testApp: TestApp;
  let checking: string;
  let savings: string;

  beforeEach(async () => {
    testApp = await createTestApp();
    checking = await createAccountFor(testApp, USER_A);
    savings = await createAccountFor(testApp, USER_A);
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("a matched internal pair leaves the totals out and moves both real balances", async () => {
    await postTransferLeg(testApp, USER_A, { account_id: checking, direction: "out" });
    await postTransferLeg(testApp, USER_A, { account_id: savings, direction: "in" });

    expect(await runTransferPairing(testApp, USER_A)).toBe(1);

    const [transfer] = await listTransfersFor(testApp, USER_A);
    expect(transfer).toMatchObject({ type: "internal", status: "matched", classification_origin: "inferred" });
    expect((await monthTransactionsFor(testApp, USER_A, MONTH)).total).toBe("0.00");
    expect(await balanceOf(testApp, USER_A, checking)).toBe("-500.00");
    expect(await balanceOf(testApp, USER_A, savings)).toBe("500.00");
  });

  it("FS-43 negative test: an internal leg is not counted in the expense total", async () => {
    await postTransferLeg(testApp, USER_A, { account_id: checking, direction: "out" });
    await postTransferLeg(testApp, USER_A, { account_id: savings, direction: "in" });
    await runTransferPairing(testApp, USER_A);

    const month = await monthTransactionsFor(testApp, USER_A, MONTH);

    expect(month.total).toBe("0.00");
    expect(month.transactions.map((transaction) => transaction.type)).toEqual(["transfer", "transfer"]);
  });

  it("a pending leg without a pair stays out of the totals and shows in the review list", async () => {
    await postTransferLeg(testApp, USER_A, { account_id: checking, direction: "out" });

    await runTransferPairing(testApp, USER_A);

    const [transfer] = await listTransfersFor(testApp, USER_A);
    expect(transfer).toMatchObject({ type: null, status: "pending", classification_origin: "pending" });
    expect((await monthTransactionsFor(testApp, USER_A, MONTH)).total).toBe("0.00");
  });

  it("a manual external flag counts as expense and survives the fallback job", async () => {
    await postTransferLeg(testApp, USER_A, { account_id: checking, direction: "out" });
    const [pending] = await listTransfersFor(testApp, USER_A);
    await callApi(testApp, USER_A, "PATCH", `/transfers/${pending?.id}`, { type: "external" });
    await postTransferLeg(testApp, USER_A, { account_id: savings, direction: "in" });

    expect(await runTransferPairing(testApp, USER_A)).toBe(0);

    const [transfer] = await listTransfersFor(testApp, USER_A);
    expect(transfer).toMatchObject({ type: "external", status: "confirmed", classification_origin: "manual" });
    expect((await monthTransactionsFor(testApp, USER_A, MONTH)).total).toBe("-500.00");
  });

  it("FS-43 negative test: inference never overwrites a manual internal flag", async () => {
    await postTransferLeg(testApp, USER_A, { account_id: checking, direction: "out" });
    const [pending] = await listTransfersFor(testApp, USER_A);
    await callApi(testApp, USER_A, "PATCH", `/transfers/${pending?.id}`, { type: "internal" });
    await postTransferLeg(testApp, USER_A, { account_id: savings, direction: "in" });

    await runTransferPairing(testApp, USER_A);

    const transfers = await listTransfersFor(testApp, USER_A);
    expect(transfers).toHaveLength(2);
    expect(transfers[0]).toMatchObject({ type: "internal", status: "confirmed", classification_origin: "manual" });
    expect(transfers[0]?.inflow_transaction_id).toBeNull();
  });

  it("another user cannot post a leg on user A's account: refused and no row is written", async () => {
    const result = await testApp.container.transfers.register(USER_B, transferLegInput({ account_id: checking }));

    expect(result).toEqual({ ok: false, error: "account-not-found" });
    expect(await countRows(testApp, "transfer")).toBe(0);
    expect(await countRows(testApp, '"transaction"')).toBe(0);
    expect(await balanceOf(testApp, USER_A, checking)).toBe("0.00");
  });

  it("another user cannot classify a transfer of user A (404)", async () => {
    await postTransferLeg(testApp, USER_A, { account_id: checking, direction: "out" });
    const [pending] = await listTransfersFor(testApp, USER_A);

    const response = await callApi(testApp, USER_B, "PATCH", `/transfers/${pending?.id}`, { type: "external" });

    expect(response.status).toBe(404);
    expect((await listTransfersFor(testApp, USER_A))[0]?.classification_origin).toBe("pending");
  });
});
