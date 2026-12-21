import { describe, expect, it } from "vitest";
import { importSessionReducer, type ImportSession } from "@/domains/finance/hooks/use-import-session";

const EMPTY: ImportSession = { queue: [], message: null };

const uploaded = { importId: "imp-1", fileName: "fatura.pdf", accountName: "Nubank" };

describe("useImportSession", () => {
  it("queues an uploaded file until the batch is confirmed", () => {
    const next = importSessionReducer(EMPTY, {
      type: "uploaded",
      outcome: { ok: true, ...uploaded },
    });

    expect(next.queue).toEqual([uploaded]);
  });

  it("shows the upload failure and keeps the queue", () => {
    const queued = { ...EMPTY, queue: [uploaded] };

    const next = importSessionReducer(queued, {
      type: "uploaded",
      outcome: { ok: false, message: "Este PDF já foi importado." },
    });

    expect(next.message).toBe("Este PDF já foi importado.");
    expect(next.queue).toEqual([uploaded]);
  });

  it("FS-48: confirming the batch empties the queue", () => {
    const queued = { ...EMPTY, queue: [uploaded] };

    const next = importSessionReducer(queued, {
      type: "confirmed",
      outcome: { ok: true },
    });

    expect(next.queue).toEqual([]);
    expect(next.message).toBeNull();
  });

  it("keeps the queue and shows the count when the extraction fails", () => {
    const queued = { ...EMPTY, queue: [uploaded] };

    const next = importSessionReducer(queued, {
      type: "confirmed",
      outcome: { ok: false, message: "1 arquivo(s) não puderam ser processados.", failures: [] },
    });

    expect(next.queue).toEqual([uploaded]);
    expect(next.message).toBe("1 arquivo(s) não puderam ser processados.");
  });

  it("removes only the discarded files from the queue", () => {
    const other = { importId: "imp-2", fileName: "extrato.pdf", accountName: "Itaú" };
    const queued = { ...EMPTY, queue: [uploaded, other] };

    const next = importSessionReducer(queued, {
      type: "discarded",
      outcome: { discardedIds: ["imp-1"], failures: [] },
    });

    expect(next.queue).toEqual([other]);
  });
});
