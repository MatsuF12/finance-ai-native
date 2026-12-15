import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { callApi, countRows, createTestApp, USER_A, type TestApp } from "@/app/tests/support/test-app.support";
import { stageAndConfirm } from "@/app/tests/support/statement-pdf.support";

const STATEMENT_LINES = ["05/11/2026 PADARIA CENTRAL -42,50", "Total da fatura -42,50"];

// Moved out of the layer-one file. Layer two (the confirmation key) is not built yet. This checks that a
// completed import cannot be completed again, so a retry writes nothing new.
describe("FS-28: a retried confirmation does not write again", () => {
  let testApp: TestApp;

  beforeEach(async () => {
    testApp = await createTestApp();
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("FS-28 negative test: a retried completion does not write a second set of lines", async () => {
    const created = await stageAndConfirm(testApp, USER_A, STATEMENT_LINES);
    expect((await callApi(testApp, USER_A, "POST", `/imports/${created.id}/complete`)).status).toBe(200);

    const retry = await callApi(testApp, USER_A, "POST", `/imports/${created.id}/complete`);

    expect(retry.status).toBe(409);
    expect(await countRows(testApp, "pdf_import_line")).toBe(1);
  });
});
