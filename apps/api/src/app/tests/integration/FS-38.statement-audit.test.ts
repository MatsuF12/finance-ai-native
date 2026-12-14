import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { callApi, countRows, createTestApp, USER_A, type TestApp } from "@/app/tests/support/test-app.support";
import { uploadStatement } from "@/app/tests/support/statement-pdf.support";

interface ImportedBody {
  id: string;
  status: string;
  lines: { id: string; line_position: number; amount: string; flagged: boolean; reviewed: boolean }[];
}

describe("FS-38: text-layer extraction and statement audit", () => {
  let testApp: TestApp;

  beforeEach(async () => {
    testApp = await createTestApp();
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("zero difference between the sum of lines and the total passes the audit", async () => {
    const body = await importJson(["05/11/2026 PADARIA CENTRAL -42,50", "Total da fatura -42,50"]);

    expect(body.status).toBe("audit_pending");
    expect(body.lines.every((line) => !line.flagged)).toBe(true);
  });

  it("a mismatch flags every line, and nothing completes until each one is reviewed", async () => {
    const body = await importJson(["05/11/2026 PADARIA CENTRAL -42,50", "Total da fatura -50,00"]);

    expect(body.status).toBe("under_review");
    expect(body.lines.every((line) => line.flagged)).toBe(true);
    expect(await complete(body.id)).toMatchObject({ status: 409, error: "review-pending" });
  });

  it("FS-38 negative test: an unreviewed flagged row blocks the import from completing", async () => {
    const body = await importJson([
      "05/11/2026 PADARIA CENTRAL -42,50",
      "07/11/2026 POSTO SHELL -7,50",
      "Total da fatura -60,00",
    ]);
    const [first, second] = body.lines;

    await review(body.id, first?.id ?? "");
    expect(await complete(body.id)).toMatchObject({ status: 409, error: "review-pending" });
    await review(body.id, second?.id ?? "");
    expect(await complete(body.id)).toMatchObject({ status: 200 });
  });

  it("FS-38 negative test: two identical same-day lines at different positions are both kept", async () => {
    const body = await importJson([
      "05/11/2026 PADARIA CENTRAL -42,50",
      "05/11/2026 PADARIA CENTRAL -42,50",
      "Total da fatura -85,00",
    ]);

    expect(body.lines.map((line) => line.line_position)).toEqual([1, 2]);
    expect(body.lines.map((line) => line.amount)).toEqual(["-42.50", "-42.50"]);
  });

  it("FS-38 negative test: an impossible calendar date fails the whole import, nothing is staged", async () => {
    const response = await uploadStatement(testApp, USER_A, [
      "31/02/2026 PADARIA CENTRAL -42,50",
      "Total da fatura -42,50",
    ]);

    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({ error: "invalid-statement-line" });
    expect(await testApp.db.query("SELECT status FROM pdf_import")).toEqual([{ status: "failed" }]);
    expect(await countRows(testApp, "pdf_import_line")).toBe(0);
  });

  it("a statement without a total cannot be verified, so its lines are flagged", async () => {
    const body = await importJson(["05/11/2026 PADARIA CENTRAL -42,50"]);

    expect(body.status).toBe("under_review");
    expect(body.lines[0]).toMatchObject({ flagged: true });
  });

  async function importJson(lines: string[]): Promise<ImportedBody> {
    const response = await uploadStatement(testApp, USER_A, lines);
    expect(response.status).toBe(201);
    return (await response.json()) as ImportedBody;
  }

  async function review(importId: string, lineId: string) {
    return callApi(testApp, USER_A, "POST", `/imports/${importId}/lines/${lineId}/review`);
  }

  async function complete(importId: string) {
    const response = await callApi(testApp, USER_A, "POST", `/imports/${importId}/complete`);
    const body = (await response.json()) as { error?: string };
    return { status: response.status, error: body.error };
  }
});
