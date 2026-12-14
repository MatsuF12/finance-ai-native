import { describe, expect, it } from "vitest";
import { storeOriginalPdf } from "@/domains/finance";
import type { ObjectStorage } from "@/shared/types";
import { createMemoryObjectStorage } from "@/infra/storage";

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
    };

    await expect(storeOriginalPdf(failing, USER_A, PDF_BYTES)).rejects.toThrow("R2 unavailable");
  });
});
