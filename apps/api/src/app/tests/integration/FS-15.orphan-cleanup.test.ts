import { afterEach, describe, expect, it, vi } from "vitest";
import { createApp, createContainer } from "@/app";
import { createPgliteDb, migrate, type PgliteDb } from "@/infra/db";
import { createMemoryObjectStorage } from "@/infra/storage";
import { sha256Hex } from "@/domains/finance";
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

const BYTES = buildStatementPdf(["05/11/2026 PADARIA CENTRAL -42,50", "Total da fatura -42,50"]);

interface Harness {
  app: ReturnType<typeof createApp>;
  db: PgliteDb;
  memory: ReturnType<typeof createMemoryObjectStorage>;
  written: string[];
}

async function setup(options: { deleteFails: boolean }): Promise<Harness> {
  const db = createPgliteDb();
  await migrate(db);
  const memory = createMemoryObjectStorage();
  const written: string[] = [];
  const storage: ObjectStorage = {
    put: async (key, body) => {
      written.push(key);
      await db.query(
        `INSERT INTO pdf_import (user_id, file_hash, r2_key, status) VALUES ($1, $2, 'r2/rival.pdf', 'staged')`,
        [USER_A, sha256Hex(BYTES)],
      );
      await memory.put(key, body);
    },
    get: (key) => memory.get(key),
    delete: (key) => (options.deleteFails ? Promise.reject(new Error("R2 unavailable")) : memory.delete(key)),
  };
  const app = createApp(
    createContainer({
      db,
      jwtKeys: TEST_JWT_KEYS,
      jwtIssuer: TEST_JWT_ISSUER,
      storage,
      clock: createFixedClock(DEFAULT_TODAY),
      inference: createFakeInference(),
    }),
  );
  return { app, db, memory, written };
}

async function uploadTo(app: Harness["app"]): Promise<Response> {
  const headers = { Authorization: `Bearer ${await tokenFor(USER_A)}` };
  const account = await app.request("/accounts", {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ name: "Conta corrente" }),
  });
  const form = new FormData();
  form.append("file", new File([BYTES], "extrato.pdf", { type: "application/pdf" }));
  form.append("account_id", ((await account.json()) as { id: string }).id);
  return app.request("/imports", { method: "POST", headers, body: form });
}

describe("FS-15: an upload whose import is not written removes the object it stored", () => {
  let harness: Harness | undefined;

  afterEach(async () => {
    vi.restoreAllMocks();
    await harness?.db.close();
  });

  it("deletes the object stored by the losing upload and answers 409", async () => {
    harness = await setup({ deleteFails: false });

    const response = await uploadTo(harness.app);

    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ error: "duplicate-import" });
    expect(harness.written).toHaveLength(1);
    expect(await harness.memory.get(harness.written[0] ?? "")).toBeNull();
    expect(harness.memory.keys()).toEqual([]);
  });

  it("keeps the 409 answer when the removal fails, and logs without the key or the user id", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    harness = await setup({ deleteFails: true });

    const response = await uploadTo(harness.app);

    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ error: "duplicate-import" });
    expect(harness.memory.keys()).toHaveLength(1);
    expect(log).toHaveBeenCalledTimes(1);
    const line = String(log.mock.calls[0]?.[0]);
    expect(line).toContain("pdf import could not remove orphan object");
    expect(line).not.toContain(USER_A);
    expect(line).not.toContain("pdf/");
  });
});
