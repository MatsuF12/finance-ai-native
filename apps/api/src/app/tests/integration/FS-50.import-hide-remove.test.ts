import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { callApi, countRows, createTestApp, USER_A, USER_B, type TestApp } from "@/app/tests/support/test-app.support";
import { stageAndConfirm, uploadStatement } from "@/app/tests/support/statement-pdf.support";

const STATEMENT_LINES = ["05/11/2026 PADARIA CENTRAL -42,50", "Total da fatura -42,50"];

async function uploadedId(testApp: TestApp, userId: string): Promise<string> {
  const response = await uploadStatement(testApp, userId, STATEMENT_LINES);
  return ((await response.json()) as { id: string }).id;
}

function listedIds(testApp: TestApp, userId: string, query = ""): Promise<string[]> {
  return callApi(testApp, userId, "GET", `/imports${query}`)
    .then((response) => response.json() as Promise<{ id: string }[]>)
    .then((items) => items.map((item) => item.id));
}

describe("FS-50: old imports can be hidden or removed", () => {
  let testApp: TestApp;

  beforeEach(async () => {
    testApp = await createTestApp();
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("hiding removes the import from the default list and keeps it with include_hidden", async () => {
    const id = await uploadedId(testApp, USER_A);

    const hidden = await callApi(testApp, USER_A, "PATCH", `/imports/${id}/hide`);

    expect(hidden.status).toBe(200);
    expect(await listedIds(testApp, USER_A)).not.toContain(id);
    expect(await listedIds(testApp, USER_A, "?include_hidden=true")).toContain(id);
    expect(await countRows(testApp, "pdf_import")).toBe(1);
  });

  it("hiding twice keeps the first hidden_at", async () => {
    const id = await uploadedId(testApp, USER_A);
    await callApi(testApp, USER_A, "PATCH", `/imports/${id}/hide`);
    const [first] = (await testApp.db.query("SELECT hidden_at FROM pdf_import WHERE id = $1", [id])) as {
      hidden_at: unknown;
    }[];

    await callApi(testApp, USER_A, "PATCH", `/imports/${id}/hide`);
    const [second] = (await testApp.db.query("SELECT hidden_at FROM pdf_import WHERE id = $1", [id])) as {
      hidden_at: unknown;
    }[];

    expect(String(second?.hidden_at)).toBe(String(first?.hidden_at));
  });

  it("another tenant cannot hide the import", async () => {
    const id = await uploadedId(testApp, USER_A);

    const other = await callApi(testApp, USER_B, "PATCH", `/imports/${id}/hide`);

    expect(other.status).toBe(404);
    expect(await listedIds(testApp, USER_A)).toContain(id);
  });

  it("removing an import deletes its record, lines and line history but keeps the stored file", async () => {
    const created = await stageAndConfirm(testApp, USER_A, STATEMENT_LINES);
    const line = created.lines[0];
    if (line === undefined) throw new Error("staged import has no lines");
    await callApi(testApp, USER_A, "PUT", `/imports/${created.id}/lines/${line.id}/category`, { category: "food" });
    expect(await countRows(testApp, "category_history")).toBe(1);

    const removed = await callApi(testApp, USER_A, "DELETE", `/imports/${created.id}`);

    expect(removed.status).toBe(200);
    expect(await countRows(testApp, "pdf_import")).toBe(0);
    expect(await countRows(testApp, "pdf_import_line")).toBe(0);
    expect(await countRows(testApp, "category_history")).toBe(0);
    expect(testApp.storage.keys()).toHaveLength(1);
    expect((await callApi(testApp, USER_A, "GET", `/imports/${created.id}`)).status).toBe(404);
  });

  it("removing a confirmed import returns 409 and writes nothing", async () => {
    const created = await stageAndConfirm(testApp, USER_A, STATEMENT_LINES);
    expect((await callApi(testApp, USER_A, "POST", `/imports/${created.id}/complete`)).status).toBe(200);

    const refused = await callApi(testApp, USER_A, "DELETE", `/imports/${created.id}`);

    expect(refused.status).toBe(409);
    expect(await refused.json()).toMatchObject({ error: "confirmed-import" });
    expect(await countRows(testApp, "pdf_import")).toBe(1);
    expect(await countRows(testApp, "pdf_import_line")).toBe(1);
    expect(await countRows(testApp, '"transaction"')).toBe(1);
  });

  it("another tenant cannot remove the import", async () => {
    const id = await uploadedId(testApp, USER_A);

    const other = await callApi(testApp, USER_B, "DELETE", `/imports/${id}`);

    expect(other.status).toBe(404);
    expect(await countRows(testApp, "pdf_import")).toBe(1);
  });
});
