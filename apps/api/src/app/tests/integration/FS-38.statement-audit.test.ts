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
  buildStatementPdf,
  stageAndConfirm,
  stageFailing,
  type BatchedImport,
} from "@/app/tests/support/statement-pdf.support";

describe("FS-38: text-layer extraction and statement audit", () => {
  let testApp: TestApp;

  beforeEach(async () => {
    testApp = await createTestApp();
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("zero difference between the sum of lines and the total passes the audit", async () => {
    const body = await importJson(["05/11/2026 PADARIA CENTRAL -42,50", "Total da fatura -42,50"]);

    expect(body.status).toBe("under_review");
    expect(body.lines.every((line) => !line.flagged)).toBe(true);
  });

  it("a mismatch flags every line, and nothing completes until each one is reviewed", async () => {
    const body = await importJson(["05/11/2026 PADARIA CENTRAL -42,50", "Total da fatura -50,00"]);

    expect(body.status).toBe("under_review");
    expect(body.lines.every((line) => line.flagged)).toBe(true);
    expect(await complete(body.id)).toMatchObject({ status: 409, error: "review-pending" });
  });

  it("FS-38 negative test: an unreviewed flagged row blocks the import from completing", async () => {
    const body = await importJson([
      "05/11/2026 PADARIA CENTRAL -42,50",
      "07/11/2026 POSTO SHELL -7,50",
      "Total da fatura -60,00",
    ]);
    const [first, second] = body.lines;

    await review(body.id, first?.id ?? "");
    expect(await complete(body.id)).toMatchObject({ status: 409, error: "review-pending" });
    await review(body.id, second?.id ?? "");
    expect(await complete(body.id)).toMatchObject({ status: 200 });
  });

  it("FS-38 negative test: a line with no account blocks completion, goes back to review, and writes no transaction", async () => {
    await createAccountFor(testApp, USER_A, "Corrente");
    const created = await testApp.container.pdfImports.create(USER_A, {
      contentType: "application/pdf",
      bytes: buildStatementPdf(["05/11/2026 PADARIA CENTRAL -42,50", "Total da fatura -42,50"]),
      accountId: null,
      cardId: null,
      statementPeriod: null,
      originalFilename: null,
    });
    if (!created.ok) throw new Error(created.error);

    const batch = await testApp.container.pdfImports.confirmBatch(USER_A, [created.value.id]);

    expect(batch.ok && batch.value[0]?.import.status).toBe("under_review");
    expect(await testApp.container.pdfImports.complete(USER_A, created.value.id, null)).toMatchObject({
      ok: false,
      error: "review-pending",
    });
    expect(await countRows(testApp, '"transaction"')).toBe(0);
    const after = await testApp.container.pdfImports.getById(USER_A, created.value.id);
    expect(after).toMatchObject({ ok: true, value: { status: "under_review" } });
    expect(after.ok && after.value.lines.map((line) => [line.flagged, line.reviewed])).toEqual([[true, false]]);
  });

  it("FS-38 negative test: two identical same-day lines at different positions are both kept", async () => {
    const body = await importJson([
      "05/11/2026 PADARIA CENTRAL -42,50",
      "05/11/2026 PADARIA CENTRAL -42,50",
      "Total da fatura -85,00",
    ]);

    expect(body.lines.map((line) => line.line_position)).toEqual([1, 2]);
    expect(body.lines.map((line) => line.amount)).toEqual(["-42.50", "-42.50"]);
  });

  it("FS-38 negative test: an impossible calendar date fails the whole import, nothing is staged", async () => {
    const batch = await stageFailing(testApp, USER_A, ["31/02/2026 PADARIA CENTRAL -42,50", "Total da fatura -42,50"]);

    expect(batch.status).toBe(422);
    expect(batch.body.results).toMatchObject([{ status: "failed", failure_code: "invalid-statement-line" }]);
    expect(await testApp.db.query("SELECT status FROM pdf_import")).toEqual([{ status: "failed" }]);
    expect(await countRows(testApp, "pdf_import_line")).toBe(0);
  });

  it("a statement without a total cannot be verified, so its lines are flagged", async () => {
    const body = await importJson(["05/11/2026 PADARIA CENTRAL -42,50"]);

    expect(body.status).toBe("under_review");
    expect(body.lines[0]).toMatchObject({ flagged: true });
  });

  async function importJson(lines: string[]): Promise<BatchedImport> {
    return stageAndConfirm(testApp, USER_A, lines);
  }

  async function review(importId: string, lineId: string) {
    return callApi(testApp, USER_A, "POST", `/imports/${importId}/lines/${lineId}/review`);
  }

  async function complete(importId: string) {
    const response = await callApi(testApp, USER_A, "POST", `/imports/${importId}/complete`);
    const body = (await response.json()) as { error?: string };
    return { status: response.status, error: body.error };
  }
});
