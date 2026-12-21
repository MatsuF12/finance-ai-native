import { describe, expect, it } from "vitest";
import { confirmImportBatch, discardImportBatch } from "@/domains/finance/components/import-batch-bar";
import type { createApiClient } from "@/infra/api-client";
import type { DecisionOutcome } from "@/domains/finance/hooks/use-import-decisions";
import type { ImportBody } from "@/domains/finance/types/finance-api.types";

type Client = ReturnType<typeof createApiClient>;

function clientAnswering(response: Response): Client {
  return { imports: { batch: { confirm: { $post: async () => response } } } } as unknown as Client;
}

describe("confirmImportBatch", () => {
  it("is ok when every import succeeded", async () => {
    const client = clientAnswering(Response.json([{ id: "imp-1", status: "under_review" }], { status: 200 }));

    expect(await confirmImportBatch(["imp-1"], "token", client)).toEqual({ ok: true });
  });

  it("maps a 422 to the failed imports with their reasons", async () => {
    const client = clientAnswering(
      Response.json(
        {
          error: "extraction-failed",
          results: [
            { id: "imp-1", status: "failed", failure_code: "no-text-layer", message: "Este PDF não tem texto." },
            { id: "imp-2", status: "under_review", failure_code: null, message: null },
          ],
        },
        { status: 422 },
      ),
    );

    expect(await confirmImportBatch(["imp-1", "imp-2"], "token", client)).toEqual({
      ok: false,
      message: "1 arquivo(s) não puderam ser processados.",
      failures: [{ importId: "imp-1", message: "Este PDF não tem texto." }],
    });
  });

  it("reports a generic failure for other error statuses", async () => {
    const client = clientAnswering(Response.json({ error: "import-not-found" }, { status: 404 }));

    expect(await confirmImportBatch(["imp-1"], "token", client)).toEqual({
      ok: false,
      message: "Não foi possível confirmar a importação.",
      failures: [],
    });
  });
});

describe("discardImportBatch", () => {
  it("discards every staged file of the batch", async () => {
    const discard = async (): Promise<DecisionOutcome> => ({ ok: true, item: {} as ImportBody });

    expect(await discardImportBatch(["imp-1", "imp-2"], "token", discard)).toEqual({
      discardedIds: ["imp-1", "imp-2"],
      failures: [],
    });
  });

  it("keeps the files that failed to discard and reports their reasons", async () => {
    const discard = async (importId: string): Promise<DecisionOutcome> =>
      importId === "imp-2"
        ? { ok: false, message: "Não foi possível descartar a importação." }
        : { ok: true, item: {} as ImportBody };

    expect(await discardImportBatch(["imp-1", "imp-2"], "token", discard)).toEqual({
      discardedIds: ["imp-1"],
      failures: [{ importId: "imp-2", message: "Não foi possível descartar a importação." }],
    });
  });
});
