import { describe, expect, it } from "vitest";
import { discardImport, resolveImportConflict } from "@/domains/finance/hooks/use-import-decisions";
import { importStatusLabel, isConflict, isDiscardable } from "@/domains/finance/utils/import-status.util";
import type { createApiClient } from "@/infra/api-client";

type Client = ReturnType<typeof createApiClient>;

const IMPORT_ID = "11111111-1111-4111-8111-111111111111";

function clientReplying(status: number, body: unknown, sent: unknown[] = []): Client {
  const respond = (request: unknown) => {
    sent.push(request);
    return Promise.resolve(new Response(JSON.stringify(body), { status }));
  };
  return {
    imports: { ":id": { discard: { $post: respond }, conflict: { $post: respond } } },
  } as unknown as Client;
}

describe("import decisions", () => {
  it("discard returns the updated import when the API accepts it", async () => {
    const client = clientReplying(200, { id: IMPORT_ID, status: "discarded" });

    const outcome = await discardImport(IMPORT_ID, "token", client);

    expect(outcome).toMatchObject({ ok: true, item: { status: "discarded" } });
  });

  it("discard of a confirmed import shows the failure message and keeps the screen", async () => {
    const outcome = await discardImport(IMPORT_ID, "token", clientReplying(409, { error: "invalid-status" }));

    expect(outcome).toEqual({ ok: false, message: "Não foi possível descartar a importação." });
  });

  it("the conflict choice reaches the API as the resolution", async () => {
    const sent: unknown[] = [];

    await resolveImportConflict(IMPORT_ID, "replace", "token", clientReplying(200, { status: "under_review" }, sent));

    expect(sent[0]).toMatchObject({ json: { resolution: "replace" } });
  });

  it("without a session the API is not called", async () => {
    const outcome = await discardImport(IMPORT_ID, null, clientReplying(200, {}));

    expect(outcome).toEqual({ ok: false, message: "Entre para continuar." });
  });
});

describe("import status for the review and the discard", () => {
  it("a conflict has its own label, can be discarded and is not a review", () => {
    expect(importStatusLabel("conflict")).toBe("Conflito de período");
    expect(isConflict("conflict")).toBe(true);
    expect(isDiscardable("conflict")).toBe(true);
  });

  it("a confirmed or discarded import cannot be discarded", () => {
    expect(isDiscardable("confirmed")).toBe(false);
    expect(isDiscardable("discarded")).toBe(false);
    expect(importStatusLabel("discarded")).toBe("Descartada");
  });
});
