import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTransferRepository } from "@/domains/finance";
import {
  callApi,
  createAccountFor,
  createTestApp,
  listTransfersFor,
  postTransferLeg,
  runTransferPairing,
  USER_A,
  USER_B,
  type TestApp,
} from "@/app/tests/support/test-app.support";

describe("FS-44: transfer pairing tolerance", () => {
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

  it("pairs a debit and a credit one cent apart and two calendar days apart (both limits inclusive)", async () => {
    await postTransferLeg(testApp, USER_A, { account_id: checking, direction: "out", amount: "100.00" });
    await postTransferLeg(testApp, USER_A, {
      account_id: savings,
      direction: "in",
      amount: "100.01",
      purchase_date: "2026-11-07",
    });

    expect(await runTransferPairing(testApp, USER_A)).toBe(1);
    expect((await listTransfersFor(testApp, USER_A))[0]?.status).toBe("matched");
  });

  it("FS-44 negative test: legs three calendar days apart are not paired", async () => {
    await postTransferLeg(testApp, USER_A, { account_id: checking, direction: "out", amount: "100.00" });
    await postTransferLeg(testApp, USER_A, {
      account_id: savings,
      direction: "in",
      amount: "100.00",
      purchase_date: "2026-11-08",
    });

    expect(await runTransferPairing(testApp, USER_A)).toBe(0);
    expect((await listTransfersFor(testApp, USER_A)).map((transfer) => transfer.status)).toEqual([
      "pending",
      "pending",
    ]);
  });

  it("does not pair amounts that differ by two cents", async () => {
    await postTransferLeg(testApp, USER_A, { account_id: checking, direction: "out", amount: "100.00" });
    await postTransferLeg(testApp, USER_A, { account_id: savings, direction: "in", amount: "100.02" });

    expect(await runTransferPairing(testApp, USER_A)).toBe(0);
  });

  it("does not pair two legs of the same account", async () => {
    await postTransferLeg(testApp, USER_A, { account_id: checking, direction: "out", amount: "100.00" });
    await postTransferLeg(testApp, USER_A, { account_id: checking, direction: "in", amount: "100.00" });

    expect(await runTransferPairing(testApp, USER_A)).toBe(0);
  });

  it("a manual marking that lands after the plan is built leaves no orphaned inflow", async () => {
    await postTransferLeg(testApp, USER_A, { account_id: checking, direction: "out", amount: "100.00" });
    await postTransferLeg(testApp, USER_A, { account_id: savings, direction: "in", amount: "100.00" });
    const legs = await listTransfersFor(testApp, USER_A);
    const outflow = legs.find((transfer) => transfer.outflow_transaction_id !== null);
    const inflow = legs.find((transfer) => transfer.inflow_transaction_id !== null);

    await callApi(testApp, USER_A, "PATCH", `/transfers/${outflow?.id}`, { type: "external" });
    const paired = await testApp.db.withTransaction((tx) =>
      createTransferRepository(tx, USER_A).pair(outflow?.id ?? "", inflow?.id ?? ""),
    );

    expect(paired).toBe(false);
    const after = await listTransfersFor(testApp, USER_A);
    expect(after.map((transfer) => transfer.id)).toContain(inflow?.id);
    expect(after.find((transfer) => transfer.id === inflow?.id)).toMatchObject({ status: "pending" });
  });

  it("never pairs legs of different users", async () => {
    const otherAccount = await createAccountFor(testApp, USER_B);
    await postTransferLeg(testApp, USER_A, { account_id: checking, direction: "out", amount: "100.00" });
    await postTransferLeg(testApp, USER_B, { account_id: otherAccount, direction: "in", amount: "100.00" });

    expect(await runTransferPairing(testApp, USER_A)).toBe(0);
    expect(await runTransferPairing(testApp, USER_B)).toBe(0);
  });
});
