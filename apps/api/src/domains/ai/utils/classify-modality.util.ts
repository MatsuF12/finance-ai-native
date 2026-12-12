import type { Result } from "@/shared/types";

export type Modality = "text" | "pdf";

export function classifyModality(contentType: string): Result<Modality, "unsupported-modality"> {
  const [mimeType = ""] = contentType.split(";");
  const modality = MODALITY_BY_MIME_TYPE.get(mimeType.trim().toLowerCase());
  if (modality === undefined) return { ok: false, error: "unsupported-modality" };

  return { ok: true, value: modality };
}

// FS-03: audio and image are out of the MVP, so only these two types are accepted.
const MODALITY_BY_MIME_TYPE: ReadonlyMap<string, Modality> = new Map([
  ["text/plain", "text"],
  ["application/pdf", "pdf"],
]);
