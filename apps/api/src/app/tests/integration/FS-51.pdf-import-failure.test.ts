import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { callApi, createTestApp, USER_A, USER_B, type TestApp } from "@/app/tests/support/test-app.support";
import {
  buildNoTextLayerPdf,
  confirmBatch,
  uploadFile,
  uploadStatement,
} from "@/app/tests/support/statement-pdf.support";

const STATEMENT_LINES = ["05/11/2026 PADARIA CENTRAL -42,50", "Total da fatura -42,50"];

describe("FS-51: a failed PDF extraction keeps its reason and answers with the right status", () => {
  let testApp: TestApp;

  beforeEach(async () => {
    testApp = await createTestApp();
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("records the extraction code and a fixed message when the batch fails a scanned PDF", async () => {
    const uploaded = await uploadFile(testApp, USER_A, buildNoTextLayerPdf(), "application/pdf");
    const { id } = (await uploaded.json()) as { id: string };

    const batch = await confirmBatch(testApp, USER_A, [id]);

    expect(batch.status).toBe(422);
    expect(await batch.json()).toMatchObject({ results: [{ status: "failed", failure_code: "no-text-layer" }] });
    expect(await testApp.db.query("SELECT status, failure_code, failure_message FROM pdf_import")).toEqual([
      {
        status: "failed",
        failure_code: "no-text-layer",
        failure_message: expect.stringContaining("texto selecionável"),
      },
    ]);
  });

  it("returns the failure reason in the batch 422 and in the list", async () => {
    const uploaded = await uploadFile(testApp, USER_A, new TextEncoder().encode("%PDF-1.4 not a real pdf"), "application/pdf");
    const { id } = (await uploaded.json()) as { id: string };

    const batch = (await (await confirmBatch(testApp, USER_A, [id])).json()) as {
      results: { id: string; failure_code: string | null; message: string | null }[];
    };
    const [listed] = (await (await callApi(testApp, USER_A, "GET", "/imports")).json()) as {
      id: string;
      failure_code: string | null;
      failure_message: string | null;
    }[];

    expect(batch.results[0]).toMatchObject({ id, failure_code: "unreadable-pdf" });
    expect(batch.results[0]?.message).toEqual(expect.any(String));
    expect(listed).toMatchObject({ id, failure_code: "unreadable-pdf", failure_message: batch.results[0]?.message });
  });

  it("answers 200 for a batch where every import succeeded", async () => {
    const uploaded = await uploadStatement(testApp, USER_A, STATEMENT_LINES);
    const { id } = (await uploaded.json()) as { id: string };

    const batch = await confirmBatch(testApp, USER_A, [id]);

    expect(batch.status).toBe(200);
    expect(await batch.json()).toEqual([expect.objectContaining({ id, status: expect.stringMatching(/audit_pending|under_review/) })]);
  });

  it("answers 422 with the extraction body when extracting a failed PDF", async () => {
    const uploaded = await uploadFile(testApp, USER_A, buildNoTextLayerPdf(), "application/pdf");
    const { id } = (await uploaded.json()) as { id: string };

    const response = await callApi(testApp, USER_A, "POST", `/imports/${id}/extract`);

    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({
      error: "extraction-failed",
      failure_code: "no-text-layer",
      message: expect.stringContaining("texto selecionável"),
    });
  });

  it("answers 200 when the extraction succeeds", async () => {
    const uploaded = await uploadStatement(testApp, USER_A, STATEMENT_LINES);
    expect(uploaded.status).toBe(201);
    const { id } = (await uploaded.json()) as { id: string };

    const response = await callApi(testApp, USER_A, "POST", `/imports/${id}/extract`);

    const body = (await response.json()) as { id: string; status: string; failure_code: string | null };
    expect(response.status).toBe(200);
    expect(body.id).toBe(id);
    expect(["audit_pending", "under_review"]).toContain(body.status);
    expect(body.failure_code).toBeNull();
  });

  it("answers 409 when the import is not staged anymore", async () => {
    const uploaded = await uploadFile(testApp, USER_A, buildNoTextLayerPdf(), "application/pdf");
    const { id } = (await uploaded.json()) as { id: string };
    await callApi(testApp, USER_A, "POST", `/imports/${id}/extract`);

    const response = await callApi(testApp, USER_A, "POST", `/imports/${id}/extract`);

    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: "invalid-status" });
  });

  it("answers 404 for another tenant's import", async () => {
    const uploaded = await uploadStatement(testApp, USER_A, STATEMENT_LINES);
    const { id } = (await uploaded.json()) as { id: string };

    const response = await callApi(testApp, USER_B, "POST", `/imports/${id}/extract`);

    expect(response.status).toBe(404);
  });
});
