import { describe, expect, it } from "vitest";
import { importSessionReducer, type ImportSession } from "@/domains/finance/hooks/use-import-session";
import type { ImportBody } from "@/domains/finance/types/finance-api.types";

const EMPTY: ImportSession = { queue: [], reviews: [], message: null };

const confirmed = { id: "imp-1", status: "under_review", lines: [] } as unknown as ImportBody;

describe("useImportSession", () => {
  it("queues an uploaded file until the batch is confirmed", () => {
    const next = importSessionReducer(EMPTY, {
      type: "uploaded",
      outcome: { ok: true, importId: "imp-1", status: "staged" },
    });

    expect(next.queue).toEqual(["imp-1"]);
    expect(next.reviews).toEqual([]);
  });

  it("shows the upload failure and keeps the queue", () => {
    const queued = { ...EMPTY, queue: ["imp-1"] };

    const next = importSessionReducer(queued, {
      type: "uploaded",
      outcome: { ok: false, message: "Este PDF já foi importado." },
    });

    expect(next.message).toBe("Este PDF já foi importado.");
    expect(next.queue).toEqual(["imp-1"]);
  });

  it("FS-48: confirming the batch empties the queue and opens the reviews", () => {
    const queued = { ...EMPTY, queue: ["imp-1"] };

    const next = importSessionReducer(queued, {
      type: "confirmed",
      outcome: { ok: true, imports: [confirmed], failedCount: 0 },
    });

    expect(next.queue).toEqual([]);
    expect(next.reviews).toEqual([confirmed]);
    expect(next.message).toBeNull();
  });

  it("reports the files that could not be read after a confirmation", () => {
    const next = importSessionReducer(EMPTY, {
      type: "confirmed",
      outcome: { ok: true, imports: [], failedCount: 2 },
    });

    expect(next.message).toBe("2 arquivo(s) não puderam ser lidos.");
  });

  it("removes a saved review from the session", () => {
    const withReview = { ...EMPTY, reviews: [confirmed] };

    const next = importSessionReducer(withReview, { type: "saved", importId: "imp-1" });

    expect(next.reviews).toEqual([]);
    expect(next.message).toBe("Lançamentos salvos.");
  });
});
