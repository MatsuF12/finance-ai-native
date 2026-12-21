import { describe, expect, it } from "vitest";
import { canRemoveImport, isStaleImport } from "@/domains/finance/utils/import-staleness.util";

const NOW = Date.parse("2026-12-20T12:00:00.000Z");
const RECENT = "2026-12-18T12:00:00.000Z";
const OLD = "2026-11-01T12:00:00.000Z";

describe("isStaleImport", () => {
  it("marks failed imports as stale regardless of age", () => {
    expect(isStaleImport({ status: "failed", created_at: RECENT }, NOW)).toBe(true);
  });

  it("marks imports older than seven days as stale", () => {
    expect(isStaleImport({ status: "under_review", created_at: OLD }, NOW)).toBe(true);
  });

  it("keeps recent open imports out of the stale group", () => {
    expect(isStaleImport({ status: "staged", created_at: RECENT }, NOW)).toBe(false);
  });
});

describe("canRemoveImport", () => {
  it("blocks removal of confirmed imports only", () => {
    expect(canRemoveImport("confirmed")).toBe(false);
    expect(canRemoveImport("failed")).toBe(true);
    expect(canRemoveImport("discarded")).toBe(true);
  });
});
