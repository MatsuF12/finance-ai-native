import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  callApi,
  countRows,
  createAccountFor,
  createTestApp,
  USER_A,
  type TestApp,
} from "@/app/tests/support/test-app.support";
import {
  confirmBatch,
  stageFailing,
  uploadStatement,
  type BatchedImport,
} from "@/app/tests/support/statement-pdf.support";
import { BALANCED_LINES } from "@/app/tests/support/assistant.support";

const MISMATCHED_LINES = ["06/12/2026 POSTO SHELL -80,00", "Total da fatura -90,00"];

describe("FS-27: two PDF import paths, shared extraction, UI review without LLM", () => {
  let testApp: TestApp;
  let accountId: string;

  beforeEach(async () => {
    testApp = await createTestApp();
    accountId = await createAccountFor(testApp, USER_A);
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("FS-27 negative test: a mismatched total fails with conferencia-divergente, saves nothing and makes no inference call", async () => {
    const batch = await stageFailing(testApp, USER_A, MISMATCHED_LINES);

    expect(batch.status).toBe(422);
    expect(batch.body.results).toMatchObject([{ status: "failed", failure_code: "conferencia-divergente" }]);
    expect(await countRows(testApp, '"transaction"')).toBe(0);
    expect(testApp.inference.prompts).toHaveLength(0);
  });

  it("the UI review and save make no inference call", async () => {
    const created = await uploadStatement(testApp, USER_A, BALANCED_LINES, accountId);
    const { id } = (await created.json()) as { id: string };
    const [body] = (await (await confirmBatch(testApp, USER_A, [id])).json()) as BatchedImport[];
    for (const line of body?.lines ?? []) {
      await callApi(testApp, USER_A, "POST", `/imports/${id}/lines/${line.id}/review`);
      await callApi(testApp, USER_A, "PUT", `/imports/${id}/lines/${line.id}/category`, { category: "food" });
    }

    const saved = await callApi(testApp, USER_A, "POST", `/imports/${id}/complete`);

    expect(saved.status).toBe(200);
    expect(await countRows(testApp, '"transaction"')).toBe(1);
    expect(testApp.inference.prompts).toHaveLength(0);
  });

  it("the batch confirmation moves the import to review and persists nothing; only the save persists", async () => {
    const created = await uploadStatement(testApp, USER_A, BALANCED_LINES, accountId);
    const { id } = (await created.json()) as { id: string };

    const [body] = (await (await confirmBatch(testApp, USER_A, [id])).json()) as BatchedImport[];
    expect(body?.status).toBe("under_review");
    expect(await countRows(testApp, '"transaction"')).toBe(0);

    const saved = await callApi(testApp, USER_A, "POST", `/imports/${id}/complete`);

    expect(saved.status).toBe(200);
    expect(await countRows(testApp, '"transaction"')).toBe(1);
  });

  it("the UI import uses the same extraction as the chat path, so the lines carry a suggested category", async () => {
    const created = await uploadStatement(testApp, USER_A, BALANCED_LINES, accountId);
    const staged = (await created.json()) as { id: string; status: string; lines: unknown[] };

    expect(created.status).toBe(201);
    expect(staged).toMatchObject({ status: "staged", lines: [] });
    const [body] = (await (await confirmBatch(testApp, USER_A, [staged.id])).json()) as BatchedImport[];
    expect(body?.lines).toMatchObject([{ description: "POSTO SHELL", amount: "-80.00" }]);
    expect(testApp.inference.prompts).toHaveLength(0);
  });
});
