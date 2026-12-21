import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createApp, createContainer } from "@/app";
import { createPgliteDb, migrate, type PgliteDb } from "@/infra/db";
import type { ObjectStorage } from "@/shared/types";
import {
  DEFAULT_TODAY,
  TEST_JWT_ISSUER,
  TEST_JWT_KEYS,
  USER_A,
  createFixedClock,
  tokenFor,
} from "@/app/tests/support/test-app.support";
import { buildStatementPdf } from "@/app/tests/support/statement-pdf.support";
import { createFakeInference } from "@/app/tests/support/inference.support";

const failingStorage: ObjectStorage = {
  put: () => Promise.reject(new Error("R2 unavailable")),
  get: () => Promise.resolve(null),
  delete: () => Promise.resolve(),
};

describe("FS-15: a storage failure ends the upload as a Result, not a 500", () => {
  let db: PgliteDb;

  beforeEach(async () => {
    db = createPgliteDb();
    await migrate(db);
  });

  afterEach(async () => {
    await db.close();
  });

  it("answers 503 storage-failed and writes no import row", async () => {
    const app = createApp(
      createContainer({
        db,
        jwtKeys: TEST_JWT_KEYS,
        jwtIssuer: TEST_JWT_ISSUER,
        storage: failingStorage,
        clock: createFixedClock(DEFAULT_TODAY),
        inference: createFakeInference(),
      }),
    );
    const headers = { Authorization: `Bearer ${await tokenFor(USER_A)}` };
    const account = await app.request("/accounts", {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Conta corrente" }),
    });
    const form = new FormData();
    const bytes = buildStatementPdf(["05/11/2026 PADARIA CENTRAL -42,50", "Total da fatura -42,50"]);
    form.append("file", new File([bytes], "extrato.pdf", { type: "application/pdf" }));
    form.append("account_id", ((await account.json()) as { id: string }).id);

    const response = await app.request("/imports", { method: "POST", headers, body: form });

    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({ error: "storage-failed" });
    expect(await db.query("SELECT count(*)::int AS n FROM pdf_import")).toEqual([{ n: 0 }]);
  });
});
