import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  callApi,
  countRows,
  createAccountFor,
  createTestApp,
  tokenFor,
  USER_A,
  USER_B,
  type TestApp,
} from "@/app/tests/support/test-app.support";
import { buildStatementPdf, confirmBatch, uploadStatement } from "@/app/tests/support/statement-pdf.support";
import { BALANCED_LINES, postAssistantMessage } from "@/app/tests/support/assistant.support";
import { createUnpdfExtractSource } from "@/infra/extract";

const OTHER_LINES = ["07/12/2026 PADARIA CENTRAL -12,00", "Total da fatura -12,00"];

describe("FS-48: bank identified by the contextual drop target", () => {
  let testApp: TestApp;
  let extractCalls: number;

  beforeEach(async () => {
    extractCalls = 0;
    const realExtract = createUnpdfExtractSource();
    testApp = await createTestApp({
      extractSource: {
        extract: (bytes) => {
          extractCalls += 1;
          return realExtract.extract(bytes);
        },
      },
    });
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("a PDF dropped on an account card is linked to that account with no extra prompt", async () => {
    const accountId = await createAccountFor(testApp, USER_A, "Itaú");

    const response = await uploadStatement(testApp, USER_A, BALANCED_LINES, accountId);

    expect(response.status).toBe(201);
    const [row] = await testApp.db.query(`SELECT account_id FROM pdf_import`);
    expect(row?.account_id).toBe(accountId);
  });

  it("FS-48 negative test: an upload without account_id is refused with 400 and nothing is stored", async () => {
    const form = new FormData();
    form.append("file", new File([buildStatementPdf(BALANCED_LINES)], "extrato.pdf", { type: "application/pdf" }));

    const response = await testApp.app.request("/imports", {
      method: "POST",
      headers: { Authorization: `Bearer ${await tokenFor(USER_A)}` },
      body: form,
    });

    expect(response.status).toBe(400);
    expect(await countRows(testApp, "pdf_import")).toBe(0);
  });

  it("FS-48 negative test: a file for a bank with no registered account is refused and nothing is processed", async () => {
    const response = await uploadStatement(testApp, USER_A, BALANCED_LINES, randomUUID());

    expect(response.status).toBe(404);
    expect(await countRows(testApp, "pdf_import")).toBe(0);
    expect(testApp.inference.prompts).toHaveLength(0);
  });

  it("FS-48 negative test: nothing is processed until one confirmation covers all files", async () => {
    const accountId = await createAccountFor(testApp, USER_A, "Itaú");
    const first = (await (await uploadStatement(testApp, USER_A, BALANCED_LINES, accountId)).json()) as { id: string };
    const second = (await (await uploadStatement(testApp, USER_A, OTHER_LINES, accountId)).json()) as { id: string };

    expect(extractCalls).toBe(0);
    expect(await countRows(testApp, "pdf_import_line")).toBe(0);

    const response = await confirmBatch(testApp, USER_A, [first.id, second.id]);

    expect(response.status).toBe(200);
    expect(extractCalls).toBe(2);
    expect(await countRows(testApp, "pdf_import_line")).toBe(2);
    expect(await testApp.db.query("SELECT status FROM pdf_import ORDER BY created_at")).toEqual([
      { status: "under_review" },
      { status: "under_review" },
    ]);
    expect(await countRows(testApp, '"transaction"')).toBe(0);
  });

  it("FS-48 negative test: a PDF sent in chat without account_id is refused with 400 and nothing is stored", async () => {
    const response = await postAssistantMessage(testApp, USER_A, { lines: BALANCED_LINES });

    expect(response.status).toBe(400);
    expect(await countRows(testApp, "pdf_import")).toBe(0);
    expect(extractCalls).toBe(0);
    expect(testApp.inference.prompts).toHaveLength(0);
  });

  it("FS-48 negative test: a batch with another user's import id answers 404 and extracts nothing", async () => {
    const accountId = await createAccountFor(testApp, USER_A, "Itaú");
    const own = (await (await uploadStatement(testApp, USER_A, BALANCED_LINES, accountId)).json()) as { id: string };
    const foreign = (await (await uploadStatement(testApp, USER_A, OTHER_LINES, accountId)).json()) as { id: string };

    const response = await callApi(testApp, USER_B, "POST", "/imports/batch/confirm", {
      import_ids: [foreign.id, own.id],
    });

    expect(response.status).toBe(404);
    expect(extractCalls).toBe(0);
    expect(await countRows(testApp, "pdf_import_line")).toBe(0);
    expect(await testApp.db.query("SELECT status FROM pdf_import ORDER BY created_at")).toEqual([
      { status: "staged" },
      { status: "staged" },
    ]);
  });
});
