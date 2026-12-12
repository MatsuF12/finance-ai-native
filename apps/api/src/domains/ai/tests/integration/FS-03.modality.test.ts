import { describe, expect, it } from "vitest";
import { classifyModality } from "@/domains/ai";

describe("FS-03: input modalities are text and PDF only", () => {
  it.each([
    ["text/plain", "text"],
    ["text/plain; charset=utf-8", "text"],
    ["application/pdf", "pdf"],
  ])("accepts %s as %s", (contentType, modality) => {
    expect(classifyModality(contentType)).toEqual({ ok: true, value: modality });
  });

  it.each(["audio/mpeg", "audio/wav", "audio/ogg", "image/png", "image/jpeg", "application/zip"])(
    "FS-03 negative test: rejects %s with unsupported-modality",
    (contentType) => {
      expect(classifyModality(contentType)).toEqual({
        ok: false,
        error: "unsupported-modality",
      });
    },
  );
});
