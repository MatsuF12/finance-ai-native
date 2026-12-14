import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { callApi, createTestApp, USER_A, type TestApp } from "@/app/tests/support/test-app.support";
import { uploadStatement } from "@/app/tests/support/statement-pdf.support";

interface ImportedLine {
  id: string;
  suggested_category: string | null;
  category: string | null;
}

interface ImportBody {
  id: string;
  lines: ImportedLine[];
}

interface HistoryRow {
  suggested_category: string | null;
  final_category: string;
}

describe("FS-17: dual categorization with suggestion history", () => {
  let testApp: TestApp;

  beforeEach(async () => {
    testApp = await createTestApp();
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("FS-17 negative test: an AI suggestion is shown but not saved as the category", async () => {
    const imported = await importPadaria();

    expect(imported.suggested_category).toBe("food");
    expect(imported.category).toBeNull();
    expect(await categoryOf(imported.id)).toBeNull();
  });

  it("writes no history at import: a suggestion is not a confirmed category", async () => {
    const imported = await importPadaria();

    expect(await historyOf(imported.id)).toEqual([]);
  });

  it("a user confirmation writes one history row with the suggestion and the final category", async () => {
    const line = await importPadaria();

    const response = await callApi(testApp, USER_A, "PUT", `/imports/${line.importId}/lines/${line.id}/category`, {
      category: "housing",
    });

    expect(response.status).toBe(200);
    expect(await categoryOf(line.id)).toBe("housing");
    expect(await historyOf(line.id)).toEqual([{ suggested_category: "food", final_category: "housing" }]);
  });

  it("a later correction appends to history and keeps the earlier rows", async () => {
    const line = await importPadaria();
    const path = `/imports/${line.importId}/lines/${line.id}/category`;

    await callApi(testApp, USER_A, "PUT", path, { category: "housing" });
    await callApi(testApp, USER_A, "PUT", path, { category: "transport" });

    expect(await historyOf(line.id)).toEqual([
      { suggested_category: "food", final_category: "housing" },
      { suggested_category: "food", final_category: "transport" },
    ]);
  });

  it("a line without a matching rule gets no suggestion and no history row", async () => {
    const response = await uploadStatement(testApp, USER_A, ["05/11/2026 LOJA XYZ -10,00", "Total da fatura -10,00"]);
    const body = (await response.json()) as ImportBody;

    expect(body.lines[0]?.suggested_category).toBeNull();
    expect(await historyOf(body.lines[0]?.id ?? "")).toEqual([]);
  });

  async function importPadaria(): Promise<ImportedLine & { importId: string }> {
    const response = await uploadStatement(testApp, USER_A, [
      "05/11/2026 PADARIA CENTRAL -42,50",
      "Total da fatura -42,50",
    ]);
    const body = (await response.json()) as ImportBody;
    const line = body.lines[0];
    if (line === undefined) throw new Error("expected one extracted line");
    return { ...line, importId: body.id };
  }

  async function categoryOf(lineId: string): Promise<string | null> {
    const [row] = await testApp.db.query("SELECT category FROM pdf_import_line WHERE id = $1", [lineId]);
    return (row?.category as string | null | undefined) ?? null;
  }

  async function historyOf(lineId: string): Promise<HistoryRow[]> {
    const rows = await testApp.db.query(
      "SELECT suggested_category, final_category FROM category_history WHERE pdf_import_line_id = $1 ORDER BY created_at, id",
      [lineId],
    );
    return rows as unknown as HistoryRow[];
  }
});
