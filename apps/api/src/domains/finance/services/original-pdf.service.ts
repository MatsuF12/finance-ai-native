import type { ObjectStorage } from "@/shared/types";

// Throws when storage fails, so a caller never gets a key for a file that was not stored.
export async function storeOriginalPdf(storage: ObjectStorage, userId: string, pdf: Uint8Array): Promise<string> {
  const key = `pdf/${userId}/${crypto.randomUUID()}.pdf`;
  await storage.put(key, pdf, "application/pdf");
  return key;
}
