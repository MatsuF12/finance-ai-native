import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { countRows, createTestApp, USER_A, type TestApp } from "@/app/tests/support/test-app.support";
import { uploadFile } from "@/app/tests/support/statement-pdf.support";

const CSV_BYTES = new TextEncoder().encode("date,description,amount\n2026-11-05,PADARIA CENTRAL,-42.50\n");

describe("FS-16: PDF is the primary import format, CSV is not implemented in the MVP", () => {
  let testApp: TestApp;

  beforeEach(async () => {
    testApp = await createTestApp();
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("FS-16 negative test: a CSV upload is rejected with 415 and nothing is parsed or stored", async () => {
    const response = await uploadFile(testApp, USER_A, CSV_BYTES, "text/csv", "extrato.csv");

    expect(response.status).toBe(415);
    expect(await response.json()).toMatchObject({ error: "unsupported-modality" });
    expect(await countRows(testApp, "pdf_import")).toBe(0);
    expect(testApp.storage.keys()).toEqual([]);
  });
});
