import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { BALANCED_LINES, postAssistantMessage } from "@/app/tests/support/assistant.support";
import { stageAndConfirm, uploadStatement } from "@/app/tests/support/statement-pdf.support";
import {
  callApi,
  countRows,
  createAccountFor,
  createTestApp,
  tokenFor,
  USER_A,
  type TestApp,
} from "@/app/tests/support/test-app.support";

const STATEMENT_LINES = ["05/11/2026 PADARIA CENTRAL -42,50", "Total da fatura -42,50"];

describe("FS-26: a staged statement can be discarded without a write", () => {
  let testApp: TestApp;

  beforeEach(async () => {
    testApp = await createTestApp();
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("discarding a reviewed import writes nothing, keeps its file and frees its hash", async () => {
    const created = await stageAndConfirm(testApp, USER_A, STATEMENT_LINES);

    const discarded = await callApi(testApp, USER_A, "POST", `/imports/${created.id}/discard`);

    expect(discarded.status).toBe(200);
    expect(await discarded.json()).toMatchObject({ status: "discarded" });
    expect(await countRows(testApp, '"transaction"')).toBe(0);
    expect(testApp.storage.keys()).toHaveLength(1);
    expect((await uploadStatement(testApp, USER_A, STATEMENT_LINES)).status).toBe(201);
  });

  it("FS-26 negative test: a confirmed import is never discarded, and its lines stay posted", async () => {
    const created = await stageAndConfirm(testApp, USER_A, STATEMENT_LINES);
    expect((await callApi(testApp, USER_A, "POST", `/imports/${created.id}/complete`)).status).toBe(200);

    const refused = await callApi(testApp, USER_A, "POST", `/imports/${created.id}/discard`);

    expect(refused.status).toBe(409);
    expect(await refused.json()).toMatchObject({ error: "invalid-status" });
    expect(await countRows(testApp, '"transaction"')).toBe(1);
  });

  it("a discarded import cannot be confirmed afterwards", async () => {
    const created = await stageAndConfirm(testApp, USER_A, STATEMENT_LINES);
    await callApi(testApp, USER_A, "POST", `/imports/${created.id}/discard`);

    const completed = await callApi(testApp, USER_A, "POST", `/imports/${created.id}/complete`);

    expect(completed.status).toBe(409);
    expect(await countRows(testApp, '"transaction"')).toBe(0);
  });

  it("the chat discards its staged statement through the assistant route", async () => {
    const accountId = await createAccountFor(testApp, USER_A, "Conta do chat");
    const chat = await postAssistantMessage(testApp, USER_A, { lines: BALANCED_LINES, accountId });
    const { import_id: importId } = (await chat.json()) as { import_id: string };

    const discarded = await testApp.app.request(`/assistant/imports/${importId}/discard`, {
      method: "POST",
      headers: { Authorization: `Bearer ${await tokenFor(USER_A)}` },
    });

    expect(discarded.status).toBe(200);
    expect(await discarded.json()).toEqual({ discarded: true });
    expect(await countRows(testApp, '"transaction"')).toBe(0);
  });

  it("another tenant cannot discard the import", async () => {
    const created = await stageAndConfirm(testApp, USER_A, STATEMENT_LINES);

    const other = await callApi(
      testApp,
      "22222222-2222-4222-8222-222222222222",
      "POST",
      `/imports/${created.id}/discard`,
    );

    expect(other.status).toBe(404);
  });
});
