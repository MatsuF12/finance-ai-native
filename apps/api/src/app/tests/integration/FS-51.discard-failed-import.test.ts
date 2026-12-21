import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { callApi, createTestApp, USER_A, USER_B, type TestApp } from "@/app/tests/support/test-app.support";
import { buildNoTextLayerPdf, buildStatementPdf, confirmBatch, uploadFile } from "@/app/tests/support/statement-pdf.support";

const BALANCED_STATEMENT = ["05/11/2026 PADARIA CENTRAL -42,50", "Total da fatura -42,50"];

describe("FS-51: a failed PDF import can be discarded, a confirmed one cannot", () => {
  let testApp: TestApp;

  beforeEach(async () => {
    testApp = await createTestApp();
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("discarding a failed import answers 200 and moves it to discarded", async () => {
    const id = await failedImportId();

    const response = await callApi(testApp, USER_A, "POST", `/imports/${id}/discard`);

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ id, status: "discarded" });
  });

  it("discarding a confirmed import is still refused", async () => {
    const uploaded = await uploadFile(testApp, USER_A, buildStatementPdf(BALANCED_STATEMENT), "application/pdf");
    const { id } = (await uploaded.json()) as { id: string };
    await confirmBatch(testApp, USER_A, [id]);
    expect((await callApi(testApp, USER_A, "POST", `/imports/${id}/complete`)).status).toBe(200);

    const response = await callApi(testApp, USER_A, "POST", `/imports/${id}/discard`);

    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: "invalid-status" });
  });

  it("another user cannot discard a failed import of this user", async () => {
    const id = await failedImportId();

    const response = await callApi(testApp, USER_B, "POST", `/imports/${id}/discard`);

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "import-not-found" });
  });

  async function failedImportId(): Promise<string> {
    const uploaded = await uploadFile(testApp, USER_A, buildNoTextLayerPdf(), "application/pdf");
    const { id } = (await uploaded.json()) as { id: string };
    await confirmBatch(testApp, USER_A, [id]);
    return id;
  }
});
