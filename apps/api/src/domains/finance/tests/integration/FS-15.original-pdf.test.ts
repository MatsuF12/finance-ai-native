import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { storeOriginalPdf } from "@/domains/finance";
import type { ObjectStorage } from "@/shared/types";
import { createMemoryObjectStorage } from "@/infra/storage";
import { createTestApp, type TestApp } from "@/app/tests/support/test-app.support";
import {
  buildNoTextLayerPdf,
  buildStatementPdf,
  confirmBatch,
  uploadFile,
} from "@/app/tests/support/statement-pdf.support";

const USER_A = "11111111-1111-4111-8111-111111111111";
const PDF_BYTES = new TextEncoder().encode("%PDF-1.7 statement");

describe("FS-15: object storage for imported PDFs from day one", () => {
  it("stores the original under a key scoped to the user and returns it intact", async () => {
    const storage = createMemoryObjectStorage();

    const key = await storeOriginalPdf(storage, USER_A, PDF_BYTES);

    expect(key.startsWith(`pdf/${USER_A}/`)).toBe(true);
    expect(await storage.get(key)).toEqual(PDF_BYTES);
  });

  it("FS-15 negative test: when storage fails, no key is returned for an unstored original", async () => {
    const failing: ObjectStorage = {
      put: () => Promise.reject(new Error("R2 unavailable")),
      get: () => Promise.resolve(null),
      delete: () => Promise.resolve(),
    };

    await expect(storeOriginalPdf(failing, USER_A, PDF_BYTES)).rejects.toThrow("R2 unavailable");
  });
});

describe("FS-15: every imported PDF is stored before extraction (import flow)", () => {
  let testApp: TestApp;

  beforeEach(async () => {
    testApp = await createTestApp();
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("stores the uploaded bytes under the user's key and keeps them intact after extraction", async () => {
    const bytes = buildStatementPdf(["05/11/2026 PADARIA CENTRAL -42,50", "Total da fatura -42,50"]);

    const response = await uploadFile(testApp, USER_A, bytes, "application/pdf");

    expect(response.status).toBe(201);
    const [key] = testApp.storage.keys();
    expect(key?.startsWith(`pdf/${USER_A}/`)).toBe(true);
    const { id } = (await response.json()) as { id: string };
    await confirmBatch(testApp, USER_A, [id]);
    expect(await testApp.storage.get(key ?? "")).toEqual(bytes);
  });

  it("keeps the original of a scanned PDF that extraction rejects", async () => {
    const uploaded = await uploadFile(testApp, USER_A, buildNoTextLayerPdf(), "application/pdf");
    const { id } = (await uploaded.json()) as { id: string };

    await confirmBatch(testApp, USER_A, [id]);

    expect(testApp.storage.keys()).toHaveLength(1);
  });
});
