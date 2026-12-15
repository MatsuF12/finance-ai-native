import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  balanceOf,
  callApi,
  createAccountFor,
  createTestApp,
  listTransfersFor,
  USER_A,
  USER_B,
  type TestApp,
} from "@/app/tests/support/test-app.support";
import {
  buildStatementPdf,
  confirmBatch,
  uploadStatement,
  type BatchedImport,
} from "@/app/tests/support/statement-pdf.support";

const CHECKING_PDF = ["05/11/2026 TRANSFERENCIA PARA POUPANCA -100,00", "Total da fatura -100,00"];
const SAVINGS_PDF = ["06/11/2026 TRANSFERENCIA DA CORRENTE 100,00", "Total da fatura 100,00"];
const BAKERY_PDF = ["05/11/2026 PADARIA CENTRAL -42,50", "Total da fatura -42,50"];

interface TransactionBody {
  amount: string;
  origin: string;
  confidence_level: string;
  account_id: string | null;
}

describe("FS-47: multiple PDF import, isolated extraction, pairing in the fallback", () => {
  let testApp: TestApp;

  beforeEach(async () => {
    testApp = await createTestApp();
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("FS-47 negative test: extraction writes no pairing field and creates no transfer leg", async () => {
    await uploadStatement(testApp, USER_A, CHECKING_PDF);
    await uploadStatement(testApp, USER_A, SAVINGS_PDF);

    const pairingColumns = await testApp.db.query(
      `SELECT column_name FROM information_schema.columns
       WHERE table_name IN ('pdf_import', 'pdf_import_line') AND column_name ~* '(pair|correl)'`,
    );
    expect(pairingColumns).toEqual([]);
    expect(await listTransfersFor(testApp, USER_A)).toEqual([]);
  });

  it("two PDFs of linked accounts become one internal pair when the second import completes", async () => {
    const checking = await createAccountFor(testApp, USER_A, "Corrente");
    const savings = await createAccountFor(testApp, USER_A, "Poupanca");
    const first = await importOf(CHECKING_PDF, checking);
    const second = await importOf(SAVINGS_PDF, savings);

    expect((await confirmAndComplete(first, savings)).status).toBe(200);
    expect((await listTransfersFor(testApp, USER_A)).map((transfer) => transfer.status)).toEqual(["pending"]);

    expect((await confirmAndComplete(second, checking)).status).toBe(200);
    const transfers = await listTransfersFor(testApp, USER_A);
    expect(transfers).toHaveLength(1);
    expect(transfers[0]).toMatchObject({ status: "matched", type: "internal", classification_origin: "inferred" });
    expect(transfers[0]?.amount).toBe("100.00");
    expect(await balanceOf(testApp, USER_A, checking)).toBe("-100.00");
    expect(await balanceOf(testApp, USER_A, savings)).toBe("100.00");
  });

  it("the legs carry the PDF origin, confidence high, and the account of their import", async () => {
    const checking = await createAccountFor(testApp, USER_A, "Corrente");
    const savings = await createAccountFor(testApp, USER_A, "Poupanca");
    await confirmAndComplete(await importOf(CHECKING_PDF, checking), savings);

    const legs = await transactionsOfNovember();

    expect(legs).toEqual([
      expect.objectContaining({ amount: "-100.00", origin: "PDF", confidence_level: "high", account_id: checking }),
    ]);
  });

  it("FS-47 negative test: a line that names no other account of the user does not become a leg", async () => {
    const checking = await createAccountFor(testApp, USER_A, "Corrente");
    await createAccountFor(testApp, USER_A, "Poupanca");

    expect((await complete(await importOf(BAKERY_PDF, checking))).status).toBe(200);

    expect(await listTransfersFor(testApp, USER_A)).toEqual([]);
    expect(await balanceOf(testApp, USER_A, checking)).toBe("-42.50");
  });

  it("FS-48 negative test: an import without account never posts a line to the account its text names", async () => {
    const savings = await createAccountFor(testApp, USER_A, "Poupanca");
    // The upload route and the chat both require an account (FS-48), so this import is built without one.
    const created = await testApp.container.pdfImports.create(USER_A, {
      contentType: "application/pdf",
      bytes: buildStatementPdf(["05/11/2026 PIX POUPANCA -42,50", "Total da fatura -42,50"]),
      accountId: null,
      originalFilename: null,
    });
    if (!created.ok) throw new Error(created.error);

    expect((await complete(created.value.id)).status).toBe(409);

    expect(await balanceOf(testApp, USER_A, savings)).toBe("0.00");
    expect(await transactionsOfNovember()).toEqual([]);
  });

  it("confirming an import twice creates each transaction once", async () => {
    const checking = await createAccountFor(testApp, USER_A, "Corrente");
    await createAccountFor(testApp, USER_A, "Poupanca");
    const importId = await importOf(BAKERY_PDF, checking);

    expect((await complete(importId)).status).toBe(200);
    expect((await complete(importId)).status).toBe(409);

    expect(await transactionsOfNovember()).toHaveLength(1);
    expect(await balanceOf(testApp, USER_A, checking)).toBe("-42.50");
  });

  it("FS-47: an unmatched leg stays in manual review as pending", async () => {
    const checking = await createAccountFor(testApp, USER_A, "Corrente");
    const savings = await createAccountFor(testApp, USER_A, "Poupanca");

    expect((await confirmAndComplete(await importOf(CHECKING_PDF, checking), savings)).status).toBe(200);

    expect((await listTransfersFor(testApp, USER_A)).map((transfer) => transfer.status)).toEqual(["pending"]);
  });

  it("answers 404 when another user uploads a PDF to this account, and stores nothing", async () => {
    const checking = await createAccountFor(testApp, USER_A, "Corrente");

    const response = await uploadStatement(testApp, USER_B, CHECKING_PDF, checking);

    expect(response.status).toBe(404);
    expect(await testApp.db.query("SELECT id FROM pdf_import")).toEqual([]);
  });

  it("answers 404 when another user completes the import, and creates no leg", async () => {
    const checking = await createAccountFor(testApp, USER_A, "Corrente");
    const importId = await importOf(CHECKING_PDF, checking);

    const response = await callApi(testApp, USER_B, "POST", `/imports/${importId}/complete`);

    expect(response.status).toBe(404);
    expect(await listTransfersFor(testApp, USER_A)).toEqual([]);
    expect(await listTransfersFor(testApp, USER_B)).toEqual([]);
  });

  async function importOf(lines: readonly string[], accountId: string): Promise<string> {
    const response = await uploadStatement(testApp, USER_A, lines, accountId);
    return ((await response.json()) as { id: string }).id;
  }

  // The batch confirmation only puts the import in review. Saving it is what posts the legs (FS-27).
  async function complete(importId: string) {
    await confirmBatch(testApp, USER_A, [importId]);
    return callApi(testApp, USER_A, "POST", `/imports/${importId}/complete`);
  }

  // The user confirms the counterpart of every line in review, then saves (decision 2026-12-14 15:05).
  async function confirmAndComplete(importId: string, counterpartAccountId: string) {
    const [batched] = (await (await confirmBatch(testApp, USER_A, [importId])).json()) as BatchedImport[];
    for (const line of batched?.lines ?? []) {
      await callApi(testApp, USER_A, "PUT", `/imports/${importId}/lines/${line.id}/counterpart`, {
        counterpart_account_id: counterpartAccountId,
      });
    }
    return callApi(testApp, USER_A, "POST", `/imports/${importId}/complete`);
  }

  async function transactionsOfNovember(): Promise<TransactionBody[]> {
    const response = await callApi(testApp, USER_A, "GET", "/transactions?competence_month=2026-11-01");
    return ((await response.json()) as { transactions: TransactionBody[] }).transactions;
  }
});
