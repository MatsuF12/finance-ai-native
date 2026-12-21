import { describe, expect, it } from "vitest";
import { confirmImportBatch } from "@/domains/finance/components/import-batch-bar";
import type { createApiClient } from "@/infra/api-client";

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
