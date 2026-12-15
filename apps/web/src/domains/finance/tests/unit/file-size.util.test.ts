import { describe, expect, it } from "vitest";
import { formatFileSize } from "@/domains/finance/utils/file-size.util";

describe("formatFileSize", () => {
  it("shows sizes in KB below 1 MB and in MB above, with the pt-BR decimal comma", () => {
    expect(formatFileSize(2048)).toBe("2 KB");
    expect(formatFileSize(1572864)).toBe("1,5 MB");
    expect(formatFileSize(null)).toBe("-");
  });
});
