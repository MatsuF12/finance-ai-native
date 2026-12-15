import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  balanceOf,
  callApi,
  countRows,
  createAccountFor,
  createTestApp,
  listTransfersFor,
  USER_A,
  USER_B,
  type TestApp,
} from "@/app/tests/support/test-app.support";
import { confirmBatch, uploadStatement } from "@/app/tests/support/statement-pdf.support";

const TRANSFER_PDF = ["05/11/2026 TRANSFERENCIA PARA POUPANCA -100,00", "Total da fatura -100,00"];
const SAVINGS_PDF = ["06/11/2026 TRANSFERENCIA DA CORRENTE 100,00", "Total da fatura 100,00"];

interface LineBody {
  id: string;
  counterpart_account_id: string | null;
  counterpart_name: string | null;
  counterpart_status: string;
}

describe("FS-47: counterpart suggested by the name in a PDF line (decision 2026-12-14 15:05)", () => {
  let testApp: TestApp;

  beforeEach(async () => {
    testApp = await createTestApp();
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("FS-47 negative test: a line naming another own account stays a suggestion and creates no transfer before confirmation", async () => {
    const checking = await createAccountFor(testApp, USER_A, "Corrente");
    const savings = await createAccountFor(testApp, USER_A, "Poupanca");
    const importId = await stagedImportOf(TRANSFER_PDF, checking);

    const [line] = await reviewLines(importId);
    expect(line).toMatchObject({
      counterpart_account_id: savings,
      counterpart_name: "Poupanca",
      counterpart_status: "suggested",
    });

    expect((await callApi(testApp, USER_A, "POST", `/imports/${importId}/complete`)).status).toBe(200);
    expect(await listTransfersFor(testApp, USER_A)).toEqual([]);
    expect(await balanceOf(testApp, USER_A, checking)).toBe("-100.00");
  });

  it("confirming the counterpart persists only the choice until save, then the save posts the leg (FS-27)", async () => {
    const checking = await createAccountFor(testApp, USER_A, "Corrente");
    const savings = await createAccountFor(testApp, USER_A, "Poupanca");
    const first = await stagedImportOf(TRANSFER_PDF, checking);
    const second = await stagedImportOf(SAVINGS_PDF, savings);
    const [firstLine] = await reviewLines(first);
    const [secondLine] = await reviewLines(second);

    expect((await confirmLine(first, firstLine?.id ?? "", savings)).status).toBe(200);
    expect((await confirmLine(second, secondLine?.id ?? "", checking)).status).toBe(200);
    expect(await listTransfersFor(testApp, USER_A)).toEqual([]);
    expect(await countRows(testApp, '"transaction"')).toBe(0);

    expect((await callApi(testApp, USER_A, "POST", `/imports/${first}/complete`)).status).toBe(200);
    expect((await listTransfersFor(testApp, USER_A)).map((transfer) => transfer.status)).toEqual(["pending"]);
    expect((await callApi(testApp, USER_A, "POST", `/imports/${second}/complete`)).status).toBe(200);
    const transfers = await listTransfersFor(testApp, USER_A);
    expect(transfers).toHaveLength(1);
    expect(transfers[0]).toMatchObject({ status: "matched", type: "internal", classification_origin: "inferred" });
  });

  it("FS-48 negative test: another user's account as counterpart answers 404 and changes nothing", async () => {
    const checking = await createAccountFor(testApp, USER_A, "Corrente");
    await createAccountFor(testApp, USER_A, "Poupanca");
    const foreign = await createAccountFor(testApp, USER_B, "Poupanca");
    const importId = await stagedImportOf(TRANSFER_PDF, checking);
    const [line] = await reviewLines(importId);

    const response = await confirmLine(importId, line?.id ?? "", foreign);

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "account-not-found" });
    const [unchanged] = await reviewLines(importId);
    expect(unchanged?.counterpart_status).toBe("suggested");
  });

  it("FS-47 negative test: the name Conta does not match CONTA DE LUZ", async () => {
    const checking = await createAccountFor(testApp, USER_A, "Corrente");
    await createAccountFor(testApp, USER_A, "Conta");
    const importId = await stagedImportOf(["05/11/2026 CONTA DE LUZ -80,00", "Total da fatura -80,00"], checking);

    const [line] = await reviewLines(importId);
    expect(line?.counterpart_status).toBe("none");
    expect(line?.counterpart_account_id).toBeNull();
  });

  it("FS-47 negative test: the institution alone does not create a suggestion", async () => {
    const checking = await createAccountFor(testApp, USER_A, "Corrente");
    await callApi(testApp, USER_A, "POST", "/accounts", { name: "Carteira", institution: "NUBANK" });
    const importId = await stagedImportOf(["05/11/2026 PIX NUBANK -50,00", "Total da fatura -50,00"], checking);

    const [line] = await reviewLines(importId);
    expect(line?.counterpart_status).toBe("none");
  });

  it("FS-47 negative test: two other accounts named in one line give no suggestion", async () => {
    const checking = await createAccountFor(testApp, USER_A, "Corrente");
    await createAccountFor(testApp, USER_A, "Poupanca");
    await createAccountFor(testApp, USER_A, "Poupanca");
    const importId = await stagedImportOf(TRANSFER_PDF, checking);

    const [line] = await reviewLines(importId);
    expect(line?.counterpart_status).toBe("none");
  });

  // The batch confirmation puts the upload in review. The lines carry the suggestion from the extraction.
  async function stagedImportOf(lines: readonly string[], accountId: string): Promise<string> {
    const uploaded = (await (await uploadStatement(testApp, USER_A, lines, accountId)).json()) as { id: string };
    await confirmBatch(testApp, USER_A, [uploaded.id]);
    return uploaded.id;
  }

  async function reviewLines(importId: string): Promise<LineBody[]> {
    const response = await callApi(testApp, USER_A, "GET", `/imports/${importId}`);
    return ((await response.json()) as { lines: LineBody[] }).lines;
  }

  function confirmLine(importId: string, lineId: string, counterpartAccountId: string) {
    return callApi(testApp, USER_A, "PUT", `/imports/${importId}/lines/${lineId}/counterpart`, {
      counterpart_account_id: counterpartAccountId,
    });
  }
});
