import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { callApi, createTestApp, USER_A, USER_B, type TestApp } from "@/app/tests/support/test-app.support";
import { buildStatementPdf, uploadFile } from "@/app/tests/support/statement-pdf.support";

const STATEMENT_LINES = ["05/11/2026 PADARIA CENTRAL -42,50", "Total da fatura -42,50"];

interface ImportSummary {
  id: string;
  original_filename: string | null;
  byte_size: number | null;
  content_type: string | null;
  status: string;
  created_at: string;
}

describe("FS-15: metadata of the imported PDF", () => {
  let testApp: TestApp;

  beforeEach(async () => {
    testApp = await createTestApp();
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("stores the original filename, size and content type, and lists them for the owner", async () => {
    const bytes = buildStatementPdf(STATEMENT_LINES);

    const uploaded = await uploadFile(testApp, USER_A, bytes, "application/pdf", "extrato-novembro.pdf");
    expect(uploaded.status).toBe(201);

    const response = await callApi(testApp, USER_A, "GET", "/imports");
    const [item] = (await response.json()) as ImportSummary[];
    expect(item).toMatchObject({
      original_filename: "extrato-novembro.pdf",
      byte_size: bytes.byteLength,
      content_type: "application/pdf",
      status: "staged",
    });
    expect(item?.created_at).toEqual(expect.any(String));
  });

  it("keeps only the basename when the filename carries folders", async () => {
    await uploadFile(testApp, USER_A, buildStatementPdf(STATEMENT_LINES), "application/pdf", "../pasta/extrato.pdf");

    const [item] = (await (await callApi(testApp, USER_A, "GET", "/imports")).json()) as ImportSummary[];
    expect(item?.original_filename).toBe("extrato.pdf");
  });

  it("answers 404 when another user asks for the detail of an import", async () => {
    const uploaded = await uploadFile(testApp, USER_A, buildStatementPdf(STATEMENT_LINES), "application/pdf");
    const { id } = (await uploaded.json()) as { id: string };

    const response = await callApi(testApp, USER_B, "GET", `/imports/${id}`);

    expect(response.status).toBe(404);
  });
});
