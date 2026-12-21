import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { stageAndConfirm } from "@/app/tests/support/statement-pdf.support";
import { countRows, createTestApp, tokenFor, USER_A, type TestApp } from "@/app/tests/support/test-app.support";

const STATEMENT_LINES = ["05/11/2026 PADARIA CENTRAL -42,50", "Total da fatura -42,50"];
const OTHER_LINES = ["06/11/2026 POSTO SHELL -80,00", "Total da fatura -80,00"];
const KEY = "confirm-0001-padaria";
const OTHER_KEY = "confirm-0002-posto";

describe("FS-28 layer 2: confirmation key", () => {
  let testApp: TestApp;

  beforeEach(async () => {
    testApp = await createTestApp();
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("a retry with the same key returns the stored outcome and writes nothing again", async () => {
    const created = await stageAndConfirm(testApp, USER_A, STATEMENT_LINES);

    const first = await completeWithKey(testApp, created.id, KEY);
    const retry = await completeWithKey(testApp, created.id, KEY);

    expect(first.status).toBe(200);
    expect(retry.status).toBe(200);
    expect(await retry.json()).toMatchObject({ id: created.id, status: "confirmed" });
    expect(await countRows(testApp, '"transaction"')).toBe(1);
    expect(await keyStatus(testApp, KEY)).toBe("confirmed");
  });

  it("the same key on another import is refused and writes nothing for it", async () => {
    const first = await stageAndConfirm(testApp, USER_A, STATEMENT_LINES);
    const other = await stageAndConfirm(testApp, USER_A, OTHER_LINES);
    await completeWithKey(testApp, first.id, KEY);

    const reused = await completeWithKey(testApp, other.id, KEY);

    expect(reused.status).toBe(409);
    expect(await reused.json()).toMatchObject({ error: "idempotency-key-reused" });
    expect(await countRows(testApp, '"transaction"')).toBe(1);
  });

  it("FS-28 negative test: two simultaneous confirmations with one key post the lines once", async () => {
    const created = await stageAndConfirm(testApp, USER_A, STATEMENT_LINES);

    const [left, right] = await Promise.all([
      completeWithKey(testApp, created.id, KEY),
      completeWithKey(testApp, created.id, KEY),
    ]);

    expect([left.status, right.status]).toEqual([200, 200]);
    expect(await countRows(testApp, '"transaction"')).toBe(1);
    expect(await countRows(testApp, "transfer")).toBe(0);
  });

  it("a different key on a confirmed import is refused, so a second save cannot post twice", async () => {
    const created = await stageAndConfirm(testApp, USER_A, STATEMENT_LINES);
    await completeWithKey(testApp, created.id, KEY);

    const again = await completeWithKey(testApp, created.id, OTHER_KEY);

    expect(again.status).toBe(409);
    expect(await countRows(testApp, '"transaction"')).toBe(1);
  });

  it("a key shorter than eight characters is refused before any read", async () => {
    const created = await stageAndConfirm(testApp, USER_A, STATEMENT_LINES);

    const refused = await completeWithKey(testApp, created.id, "short");

    expect(refused.status).toBe(400);
    expect(await countRows(testApp, '"transaction"')).toBe(0);
  });
});

async function completeWithKey(testApp: TestApp, importId: string, key: string) {
  return testApp.app.request(`/imports/${importId}/complete`, {
    method: "POST",
    headers: { Authorization: `Bearer ${await tokenFor(USER_A)}`, "Idempotency-Key": key },
  });
}

async function keyStatus(testApp: TestApp, key: string): Promise<string | undefined> {
  const [row] = await testApp.db.query("SELECT status FROM import_confirmation WHERE idempotency_key = $1", [key]);
  return row?.status as string | undefined;
}
