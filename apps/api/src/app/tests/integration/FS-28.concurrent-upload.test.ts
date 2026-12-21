import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createPdfImportRepository } from "@/domains/finance";
import { countRows, createTestApp, USER_A, type TestApp } from "@/app/tests/support/test-app.support";
import { uploadStatement } from "@/app/tests/support/statement-pdf.support";

const STATEMENT_LINES = ["05/11/2026 PADARIA CENTRAL -42,50", "Total da fatura -42,50"];

describe("FS-28: concurrent identical uploads", () => {
  let testApp: TestApp;

  beforeEach(async () => {
    testApp = await createTestApp();
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("FS-28 negative test: two identical uploads at once keep one import and answer 409 to the other", async () => {
    const [first, second] = await Promise.all([
      uploadStatement(testApp, USER_A, STATEMENT_LINES),
      uploadStatement(testApp, USER_A, STATEMENT_LINES),
    ]);

    expect([first.status, second.status].sort()).toEqual([201, 409]);
    expect(await countRows(testApp, "pdf_import")).toBe(1);
  });

  it("the unique violation on the hash becomes null in the repository, not an error", async () => {
    await testApp.db.query(`INSERT INTO "user" (id, email, name) VALUES ($1, 'a@example.com', 'A')`, [USER_A]);
    const repo = createPdfImportRepository(testApp.db, USER_A);
    const fileHash = "a".repeat(64);

    const metadata = {
      accountId: null,
      cardId: null,
      cycleStart: null,
      status: "staged" as const,
      originalFilename: null,
      byteSize: 1,
      contentType: "application/pdf",
    };
    const created = await repo.insert({ fileHash, r2Key: "pdf/first.pdf", ...metadata });
    const duplicate = await repo.insert({ fileHash, r2Key: "pdf/second.pdf", ...metadata });

    expect(created).not.toBeNull();
    expect(duplicate).toBeNull();
  });
});
