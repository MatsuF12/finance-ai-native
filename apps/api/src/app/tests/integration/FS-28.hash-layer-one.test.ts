import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { countRows, createTestApp, USER_A, USER_B, type TestApp } from "@/app/tests/support/test-app.support";
import {
  buildStatementPdf,
  stageAndConfirm,
  uploadFile,
  uploadStatement,
} from "@/app/tests/support/statement-pdf.support";

const STATEMENT_LINES = ["05/11/2026 PADARIA CENTRAL -42,50", "Total da fatura -42,50"];

describe("FS-28: two-layer idempotency, layer 1 at PDF ingress", () => {
  let testApp: TestApp;

  beforeEach(async () => {
    testApp = await createTestApp();
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("FS-28 negative test: re-sending the same PDF is blocked with 409 and writes nothing", async () => {
    await uploadStatement(testApp, USER_A, STATEMENT_LINES);

    const again = await uploadStatement(testApp, USER_A, STATEMENT_LINES);

    expect(again.status).toBe(409);
    expect(await again.json()).toMatchObject({ error: "duplicate-import" });
    expect(await countRows(testApp, "pdf_import")).toBe(1);
    expect(testApp.storage.keys()).toHaveLength(1);
  });

  it("the same bytes under another file name are still a duplicate", async () => {
    await uploadStatement(testApp, USER_A, STATEMENT_LINES);

    const renamed = await uploadFile(
      testApp,
      USER_A,
      buildStatementPdf(STATEMENT_LINES),
      "application/pdf",
      "copia.pdf",
    );

    expect(renamed.status).toBe(409);
  });

  it("a different PDF for the same user is accepted", async () => {
    await uploadStatement(testApp, USER_A, STATEMENT_LINES);

    const other = await uploadStatement(testApp, USER_A, ["06/11/2026 POSTO SHELL -80,00", "Total da fatura -80,00"]);

    expect(other.status).toBe(201);
  });

  it("the hash is scoped per user: user B can import the same bytes as user A", async () => {
    await uploadStatement(testApp, USER_A, STATEMENT_LINES);

    const forB = await uploadStatement(testApp, USER_B, STATEMENT_LINES);

    expect(forB.status).toBe(201);
  });

  it("a failed import frees its hash, so the same file can be sent again", async () => {
    // Failed imports free the hash (rule in the 0003 migration header). The same file is staged again, not 409.
    const badLines = ["31/02/2026 PADARIA CENTRAL -42,50", "Total da fatura -42,50"];
    const first = await stageAndConfirm(testApp, USER_A, badLines);
    const retry = await uploadStatement(testApp, USER_A, badLines);

    expect(first).toMatchObject({ status: "failed", extraction_error: "invalid-statement-line" });
    expect(retry.status).toBe(201);
    expect(await testApp.db.query("SELECT status FROM pdf_import ORDER BY created_at")).toEqual([
      { status: "failed" },
      { status: "staged" },
    ]);
  });
});
