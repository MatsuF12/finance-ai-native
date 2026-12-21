import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  callApi,
  createAccountFor,
  createTestApp,
  postTransferLeg,
  runTransferPairing,
  USER_A,
  USER_B,
  type TestApp,
} from "@/app/tests/support/test-app.support";

const MONTH = "2026-11-01";

interface MovementsBody {
  movements: {
    id: string;
    transfer: {
      status: string;
      type: string | null;
      classification_origin: string;
      counterpart_account_id: string | null;
      counterpart_account_name: string | null;
    } | null;
  }[];
}

describe("FS-43: account movements carry the transfer leg, its counterpart and its classification", () => {
  let testApp: TestApp;
  let checking: string;
  let savings: string;

  beforeEach(async () => {
    testApp = await createTestApp();
    checking = await createAccountFor(testApp, USER_A, "Conta corrente");
    savings = await createAccountFor(testApp, USER_A, "Poupança");
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("a matched pair shows the other account by name and the inferred classification", async () => {
    await postTransferLeg(testApp, USER_A, { account_id: checking, direction: "out", amount: "100.00" });
    await postTransferLeg(testApp, USER_A, { account_id: savings, direction: "in", amount: "100.00" });
    expect(await runTransferPairing(testApp, USER_A)).toBe(1);

    const body = await movementsOf(testApp, checking);

    expect(body.movements).toHaveLength(1);
    expect(body.movements[0]?.transfer).toMatchObject({
      status: "matched",
      type: "internal",
      classification_origin: "inferred",
      counterpart_account_id: savings,
      counterpart_account_name: "Poupança",
    });
  });

  it("a leg waiting for its pair has no counterpart yet", async () => {
    await postTransferLeg(testApp, USER_A, { account_id: checking, direction: "out", amount: "100.00" });

    const body = await movementsOf(testApp, checking);

    expect(body.movements[0]?.transfer).toMatchObject({
      status: "pending",
      counterpart_account_id: null,
      counterpart_account_name: null,
    });
  });

  it("lists only the movements of the requested account", async () => {
    await postTransferLeg(testApp, USER_A, { account_id: checking, direction: "out", amount: "100.00" });
    await postTransferLeg(testApp, USER_A, { account_id: checking, direction: "out", amount: "5.00" });
    await postTransferLeg(testApp, USER_A, { account_id: savings, direction: "in", amount: "100.00" });

    const body = await movementsOf(testApp, savings);

    expect(body.movements).toHaveLength(1);
  });

  it("another tenant cannot read the movements of the account", async () => {
    const response = await callApi(testApp, USER_B, "GET", `/accounts/${checking}/movements?competence_month=${MONTH}`);

    expect(response.status).toBe(404);
  });

  it("the number of queries does not grow with the number of legs (no N+1)", async () => {
    await postTransferLeg(testApp, USER_A, { account_id: checking, direction: "out", amount: "100.00" });
    await postTransferLeg(testApp, USER_A, { account_id: savings, direction: "in", amount: "100.00" });
    await runTransferPairing(testApp, USER_A);
    const withOnePair = await countQueries(testApp, () => movementsOf(testApp, checking));

    for (const amount of ["11.00", "12.00", "13.00"]) {
      await postTransferLeg(testApp, USER_A, { account_id: checking, direction: "out", amount });
      await postTransferLeg(testApp, USER_A, { account_id: savings, direction: "in", amount });
    }
    await runTransferPairing(testApp, USER_A);
    const withFourPairs = await countQueries(testApp, () => movementsOf(testApp, checking));

    expect((await movementsOf(testApp, checking)).movements).toHaveLength(4);
    expect(withFourPairs).toBe(withOnePair);
  });
});

async function movementsOf(testApp: TestApp, accountId: string): Promise<MovementsBody> {
  const response = await callApi(testApp, USER_A, "GET", `/accounts/${accountId}/movements?competence_month=${MONTH}`);
  return (await response.json()) as MovementsBody;
}

async function countQueries(testApp: TestApp, read: () => Promise<unknown>): Promise<number> {
  const original = testApp.db.query.bind(testApp.db);
  let count = 0;
  testApp.db.query = (sql, params) => {
    count += 1;
    return original(sql, params);
  };
  try {
    await read();
  } finally {
    testApp.db.query = original;
  }
  return count;
}
