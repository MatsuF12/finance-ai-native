import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { MAX_PDF_UPLOAD_BYTES } from "@/domains/finance";
import { countRows, createTestApp, USER_A, type TestApp } from "@/app/tests/support/test-app.support";
import {
  buildNoTextLayerPdf,
  buildStatementPdf,
  uploadFile,
  uploadStatement,
} from "@/app/tests/support/statement-pdf.support";

const STATEMENT_LINES = [
  "05/11/2026 PADARIA CENTRAL -42,50",
  "07/11/2026 POSTO SHELL -150,00",
  "Total da fatura -192,50",
];

describe("FS-10: transaction import via PDF statements", () => {
  let testApp: TestApp;

  beforeEach(async () => {
    testApp = await createTestApp();
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("accepts a PDF statement and returns the extracted rows for review", async () => {
    const response = await uploadStatement(testApp, USER_A, STATEMENT_LINES);
    const body = (await response.json()) as { status: string; statement_total: string; lines: unknown[] };

    expect(response.status).toBe(201);
    expect(body).toMatchObject({ status: "audit_pending", statement_total: "-192.50" });
    expect(body.lines).toHaveLength(2);
    expect(await testApp.db.query("SELECT DISTINCT origin, confidence_level FROM pdf_import_line")).toEqual([
      { origin: "PDF", confidence_level: "high" },
    ]);
  });

  it("answers 413 for a PDF above the 10 MB limit, before anything is stored", async () => {
    const oversized = new Uint8Array(MAX_PDF_UPLOAD_BYTES + 1);

    const response = await uploadFile(testApp, USER_A, oversized, "application/pdf");

    expect(response.status).toBe(413);
    expect(await response.json()).toMatchObject({ error: "file-too-large" });
    expect(await countRows(testApp, "pdf_import")).toBe(0);
    expect(testApp.storage.keys()).toEqual([]);
  });

  it("rejects a scanned PDF (no text layer) with a clear message and no lines", async () => {
    const response = await uploadFile(testApp, USER_A, buildNoTextLayerPdf(), "application/pdf");
    const body = (await response.json()) as { error: string; message: string };

    expect(response.status).toBe(422);
    expect(body.error).toBe("no-text-layer");
    expect(body.message).toContain("OCR");
    expect(await countRows(testApp, "pdf_import_line")).toBe(0);
  });

  it("answers 422 for a file typed as PDF whose bytes are not a PDF", async () => {
    const response = await uploadFile(testApp, USER_A, new TextEncoder().encode("not a pdf"), "application/pdf");

    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({ error: "unreadable-pdf" });
  });

  it.each([
    ["text/plain", "statement.txt"],
    ["text/csv", "statement.csv"],
    ["image/png", "statement.png"],
    ["audio/mpeg", "statement.mp3"],
  ])("FS-10 negative test: a %s upload (%s) is rejected with 415", async (contentType, name) => {
    const response = await uploadFile(testApp, USER_A, buildStatementPdf(STATEMENT_LINES), contentType, name);

    expect(response.status).toBe(415);
    expect(await response.json()).toMatchObject({ error: "unsupported-modality" });
    expect(await countRows(testApp, "pdf_import")).toBe(0);
  });
});
