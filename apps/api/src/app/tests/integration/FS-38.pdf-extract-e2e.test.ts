import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { callApi, countRows, createTestApp, USER_A, USER_B, type TestApp } from "@/app/tests/support/test-app.support";
import {
  buildNoTextLayerPdf,
  buildStatementPagesPdf,
  buildStatementPdf,
  confirmBatch,
  uploadFile,
  type BatchedImport,
} from "@/app/tests/support/statement-pdf.support";
import {
  SECTIONED_STATEMENT_PAGES,
  withLine,
} from "@/infra/extract/tests/support/sectioned-statement.fixture";

interface FailedBatch {
  error: string;
  results: { id: string; status: string; failure_code: string | null; message: string | null }[];
}

describe("FS-38: PDF statement goes from upload to confirmation with a synthetic layout", () => {
  let testApp: TestApp;

  beforeEach(async () => {
    testApp = await createTestApp();
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("stages the sections of a two-page statement with their dates and signs, and no summary row", async () => {
    const [entry] = await stageOk(buildStatementPagesPdf(SECTIONED_STATEMENT_PAGES));

    expect(entry).toMatchObject({ status: "under_review", statement_total: "10.00" });
    expect(entry?.lines).toHaveLength(5);
    expect(await storedLines()).toEqual([
      { purchase_date: "2026-12-03", description: "transferência recebida exemplo", amount: "200.00" },
      { purchase_date: "2026-12-03", description: "Lançamento sem descrição no extrato", amount: "100.00" },
      { purchase_date: "2026-12-03", description: "compra exemplo", amount: "-150.00" },
      { purchase_date: "2026-12-05", description: "mercado exemplo", amount: "-100.00" },
      { purchase_date: "2026-12-05", description: "padaria exemplo", amount: "-40.00" },
    ]);
  });

  it("confirming the reviewed statement writes one transaction per line", async () => {
    const [entry] = await stageOk(buildStatementPagesPdf(SECTIONED_STATEMENT_PAGES));

    const completed = await callApi(testApp, USER_A, "POST", `/imports/${entry?.id ?? ""}/complete`);

    expect(completed.status).toBe(200);
    expect(await completed.json()).toMatchObject({ status: "confirmed" });
    expect(await countRows(testApp, '"transaction"')).toBe(5);
  });

  it("a day that differs from its transactions fails explicitly and saves nothing", async () => {
    const failed = await stageFailed(
      buildStatementPagesPdf(withLine(SECTIONED_STATEMENT_PAGES, "total de saídas - 150,00", "total de saídas - 160,00")),
    );

    expect(failed.status).toBe(422);
    expect(failed.body).toMatchObject({
      error: "extraction-failed",
      results: [{ status: "failed", failure_code: "conferencia-divergente" }],
    });
    expect(failed.body.results[0]?.message).toContain("não fechou");
    expect(await storedLines()).toEqual([]);
    expect(await countRows(testApp, '"transaction"')).toBe(0);
  });

  it("a summary that does not close fails explicitly and saves nothing", async () => {
    const failed = await stageFailed(buildStatementPagesPdf(withLine(SECTIONED_STATEMENT_PAGES, "111,50", "111,00")));

    expect(failed.status).toBe(422);
    expect(failed.body.results[0]?.failure_code).toBe("conferencia-divergente");
    expect(await storedLines()).toEqual([]);
  });

  it("a legacy layout whose every line has its own sign imports and keeps each sign", async () => {
    const [entry] = await stageOk(buildStatementPdf(["01 DEZ 2026 LOJA EXEMPLO + 10,00", "02 DEZ 2026 PADARIA EXEMPLO - 5,00"]));

    expect(entry?.lines).toHaveLength(2);
    expect(await storedLines()).toEqual([
      { purchase_date: "2026-12-01", description: "LOJA EXEMPLO", amount: "10.00" },
      { purchase_date: "2026-12-02", description: "PADARIA EXEMPLO", amount: "-5.00" },
    ]);
  });

  it("a legacy layout without sign and without section fails with sinal-indeterminado and saves nothing", async () => {
    const failed = await stageFailed(buildStatementPdf(["05 DEZ 2026 PADARIA EXEMPLO 42,50", "Total da fatura -42,50"]));

    expect(failed.status).toBe(422);
    expect(failed.body).toMatchObject({
      error: "extraction-failed",
      results: [{ status: "failed", failure_code: "sinal-indeterminado" }],
    });
    expect(failed.body.results[0]?.message).toContain("entradas ou saídas");
    expect(failed.body.results[0]?.message).toContain("Nada foi salvo.");
    expect(await storedLines()).toEqual([]);
    expect(await countRows(testApp, '"transaction"')).toBe(0);
  });

  it("a staged statement and its failed import stay invisible to another user", async () => {
    const [entry] = await stageOk(buildStatementPagesPdf(SECTIONED_STATEMENT_PAGES));
    const failed = await stageFailed(buildStatementPdf(["05 DEZ 2026 PADARIA EXEMPLO 42,50"]));
    const failedId = failed.body.results[0]?.id ?? "";

    const listed = await callApi(testApp, USER_B, "GET", "/imports");
    expect(await listed.json()).toEqual([]);
    const completed = await callApi(testApp, USER_B, "POST", `/imports/${entry?.id ?? ""}/complete`);
    expect(completed.status).toBe(404);
    const discarded = await callApi(testApp, USER_B, "POST", `/imports/${failedId}/discard`);
    expect(discarded.status).toBe(404);
    expect(await countRows(testApp, '"transaction"')).toBe(0);
  });

  it("a text layer without any transaction reports that no transactions were found", async () => {
    const failed = await stageFailed(buildStatementPdf(["Extrato da conta exemplo", "Vencimento 10/12/2026"]));

    expect(failed.status).toBe(422);
    expect(failed.body).toMatchObject({ results: [{ status: "failed", failure_code: "no-transactions" }] });
    expect(failed.body.results[0]?.message).toBe(
      "Não encontramos lançamentos neste PDF. Confira se é o extrato ou a fatura certa.",
    );
    expect(await storedLines()).toEqual([]);
  });

  it("a scanned PDF without a text layer fails with a clear message and saves nothing", async () => {
    const failed = await stageFailed(buildNoTextLayerPdf());

    expect(failed.status).toBe(422);
    expect(failed.body).toMatchObject({ results: [{ status: "failed", failure_code: "no-text-layer" }] });
    expect(failed.body.results[0]?.message).toContain("texto selecionável");
    expect(await storedLines()).toEqual([]);
  });

  it("a truncated PDF fails as unreadable and saves nothing", async () => {
    const full = buildStatementPagesPdf(SECTIONED_STATEMENT_PAGES);

    const failed = await stageFailed(full.slice(0, Math.floor(full.length / 3)));

    expect(failed.status).toBe(422);
    expect(failed.body.results[0]?.failure_code).toBe("unreadable-pdf");
    expect(await storedLines()).toEqual([]);
    expect(await countRows(testApp, '"transaction"')).toBe(0);
  });

  it("a plain text file sent as PDF is rejected before anything is stored", async () => {
    const response = await uploadFile(testApp, USER_A, new TextEncoder().encode("Extrato em texto puro"), "application/pdf");

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "invalid-pdf", message: "O arquivo não é um PDF válido." });
    expect(await countRows(testApp, "pdf_import")).toBe(0);
  });

  it("a non-PDF content type is rejected with a clear message before anything is stored", async () => {
    const response = await uploadFile(testApp, USER_A, buildStatementPdf(["05 DEZ 2026 ESTORNO 10,00"]), "text/csv");

    expect(response.status).toBe(415);
    expect(await response.json()).toEqual({ error: "unsupported-modality", message: "Só PDF é aceito na importação." });
    expect(await countRows(testApp, "pdf_import")).toBe(0);
  });

  async function stageOk(bytes: Uint8Array): Promise<BatchedImport[]> {
    const response = await stage(bytes);
    expect(response.status).toBe(200);
    return (await response.json()) as BatchedImport[];
  }

  async function stageFailed(bytes: Uint8Array): Promise<{ status: number; body: FailedBatch }> {
    const response = await stage(bytes);
    return { status: response.status, body: (await response.json()) as FailedBatch };
  }

  async function stage(bytes: Uint8Array) {
    const uploaded = await uploadFile(testApp, USER_A, bytes, "application/pdf");
    expect(uploaded.status).toBe(201);
    const { id } = (await uploaded.json()) as { id: string };
    return confirmBatch(testApp, USER_A, [id]);
  }

  async function storedLines() {
    return testApp.db.query(
      "SELECT to_char(purchase_date, 'YYYY-MM-DD') AS purchase_date, description, amount::text AS amount FROM pdf_import_line ORDER BY line_position",
    );
  }
});
