import type { ObjectStorage } from "@/shared/types";

export async function storeOriginalPdf(storage: ObjectStorage, userId: string, pdf: Uint8Array): Promise<string> {
  const key = `pdf/${userId}/${crypto.randomUUID()}.pdf`;
  await storage.put(key, pdf, "application/pdf");
  return key;
}
