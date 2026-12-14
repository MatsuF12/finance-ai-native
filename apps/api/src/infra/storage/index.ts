import type { ObjectStorage } from "@/shared/types";
import { createMemoryObjectStorage } from "@/infra/storage/memory.adapter";
import { createR2Client, createR2ObjectStorage, type R2Credentials } from "@/infra/storage/r2.adapter";

export { createMemoryObjectStorage, type MemoryObjectStorage } from "@/infra/storage/memory.adapter";
export { createR2Client, createR2ObjectStorage, type R2Credentials } from "@/infra/storage/r2.adapter";

export interface R2Settings extends R2Credentials {
  bucket: string;
}

// Without R2 settings, objects stay in memory. loadConfig refuses that in production.
export function selectObjectStorage(r2: R2Settings | undefined): ObjectStorage {
  if (r2 === undefined) return createMemoryObjectStorage();
  return createR2ObjectStorage({ client: createR2Client(r2), bucket: r2.bucket });
}
