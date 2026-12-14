import { createHash } from "node:crypto";

// FS-28 layer 1: the same bytes always give the same hash, whatever the file name.
export function sha256Hex(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}
