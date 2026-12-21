import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildStatementPdf, confirmBatch, stageAndConfirm } from "@/app/tests/support/statement-pdf.support";
import {
  callApi,
  cardPayload,
  countRows,
  createAccountFor,
  createTestApp,
  tokenFor,
  USER_A,
  USER_B,
  type TestApp,
} from "@/app/tests/support/test-app.support";

const CYCLE_NOV = "2026-11-04";
const CYCLE_DEC = "2026-12-04";
const INVOICE = ["05/11/2026 PADARIA CENTRAL -42,50", "Total da fatura -42,50"];
const OTHER_INVOICE = ["06/11/2026 MERCADO CENTRAL -10,00", "Total da fatura -10,00"];
const LINE_AFTER_CYCLE = ["05/12/2026 POSTO SHELL -80,00", "Total da fatura -80,00"];

describe("FS-28: a card invoice is identified by its card and its cycle", () => {
  let testApp: TestApp;
  let account: string;
  let card: string;

  beforeEach(async () => {
    testApp = await createTestApp();
    account = await createAccountFor(testApp, USER_A, "Conta corrente");
    card = await createCardFor(testApp, USER_A, account);
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("FS-28 negative test: a second invoice of the same card and cycle is a conflict at upload, with nothing extracted", async () => {
    const first = await uploadInvoice(testApp, INVOICE, { account, card, cycle: CYCLE_NOV });
    const second = await uploadInvoice(testApp, OTHER_INVOICE, { account, card, cycle: CYCLE_NOV });

    expect(first.status).toBe(201);
    expect(second.status).toBe(201);
    const secondBody = (await second.json()) as { id: string; status: string; card_id: string };
    expect(secondBody).toMatchObject({ status: "conflict", card_id: card });
    expect(await linesOf(testApp, secondBody.id)).toBe(0);
    expect(await countRows(testApp, "pdf_import_line")).toBe(0);
  });

  it("the conflict is not extracted by the batch either, and waits in conflict", async () => {
    await uploadInvoice(testApp, INVOICE, { account, card, cycle: CYCLE_NOV });
    const second = (await (
      await uploadInvoice(testApp, OTHER_INVOICE, { account, card, cycle: CYCLE_NOV })
    ).json()) as {
      id: string;
    };

    const [entry] = (await (await confirmBatch(testApp, USER_A, [second.id])).json()) as { status: string }[];

    expect(entry?.status).toBe("conflict");
    expect(await countRows(testApp, "pdf_import_line")).toBe(0);
  });

  it("the same card with another cycle is not a conflict, even when the dates overlap", async () => {
    await uploadInvoice(testApp, INVOICE, { account, card, cycle: CYCLE_NOV });

    const other = await uploadInvoice(testApp, OTHER_INVOICE, { account, card, cycle: CYCLE_DEC });

    expect(await other.json()).toMatchObject({ status: "staged" });
  });

  it("two cards of the same account in the same cycle are not a conflict", async () => {
    const second = await createCardFor(testApp, USER_A, account, "Cartão 2");
    await uploadInvoice(testApp, INVOICE, { account, card, cycle: CYCLE_NOV });

    const other = await uploadInvoice(testApp, OTHER_INVOICE, { account, card: second, cycle: CYCLE_NOV });

    expect(await other.json()).toMatchObject({ status: "staged" });
  });

  it("a bank statement of the same account and dates is not a conflict with a card invoice", async () => {
    await uploadInvoice(testApp, INVOICE, { account, card, cycle: CYCLE_NOV });

    const bank = await stageAndConfirm(testApp, USER_A, OTHER_INVOICE, account);

    expect(bank.status).toBe("under_review");
  });

  it("a card linked to another account is refused, and nothing is stored", async () => {
    const elsewhere = await createAccountFor(testApp, USER_A, "Outra conta");

    const refused = await uploadInvoice(testApp, INVOICE, { account: elsewhere, card, cycle: CYCLE_NOV });

    expect(refused.status).toBe(422);
    expect(await refused.json()).toMatchObject({ error: "card-account-mismatch" });
    expect(await countRows(testApp, "pdf_import")).toBe(0);
  });

  it("another tenant's card reads as not found", async () => {
    const accountB = await createAccountFor(testApp, USER_B, "Conta B");

    const refused = await uploadInvoice(testApp, INVOICE, { account: accountB, card, cycle: CYCLE_NOV, user: USER_B });

    expect(refused.status).toBe(404);
    expect(await refused.json()).toMatchObject({ error: "card-not-found" });
  });

  it("a cycle that is not a real cycle of the card is refused", async () => {
    const refused = await uploadInvoice(testApp, INVOICE, { account, card, cycle: "2026-11-05" });

    expect(refused.status).toBe(422);
    expect(await refused.json()).toMatchObject({ error: "invalid-statement-cycle" });
  });

  it("a card without its cycle is refused before anything is stored", async () => {
    const refused = await uploadInvoice(testApp, INVOICE, { account, card });

    expect(refused.status).toBe(400);
    expect(await countRows(testApp, "pdf_import")).toBe(0);
  });

  it("keep_existing discards the new invoice and leaves the first one untouched", async () => {
    const first = (await (await uploadInvoice(testApp, INVOICE, { account, card, cycle: CYCLE_NOV })).json()) as {
      id: string;
    };
    const second = (await (
      await uploadInvoice(testApp, OTHER_INVOICE, { account, card, cycle: CYCLE_NOV })
    ).json()) as {
      id: string;
    };

    const kept = await callApi(testApp, USER_A, "POST", `/imports/${second.id}/conflict`, {
      resolution: "keep_existing",
    });

    expect(await kept.json()).toMatchObject({ status: "discarded" });
    expect(await statusOf(testApp, first.id)).toBe("staged");
  });

  it("replace discards the first invoice, stages the new one for the batch, and posts it on its card and cycle", async () => {
    const first = (await (await uploadInvoice(testApp, INVOICE, { account, card, cycle: CYCLE_NOV })).json()) as {
      id: string;
    };
    const second = (await (
      await uploadInvoice(testApp, OTHER_INVOICE, { account, card, cycle: CYCLE_NOV })
    ).json()) as {
      id: string;
    };

    const replaced = await callApi(testApp, USER_A, "POST", `/imports/${second.id}/conflict`, {
      resolution: "replace",
    });
    expect(await replaced.json()).toMatchObject({ status: "staged" });
    expect(await statusOf(testApp, first.id)).toBe("discarded");

    await confirmBatch(testApp, USER_A, [second.id]);
    expect((await callApi(testApp, USER_A, "POST", `/imports/${second.id}/complete`)).status).toBe(200);
    expect(await postedOf(testApp)).toEqual([
      { card_id: card, account_id: null, statement_period: CYCLE_NOV, amount: "-10.00" },
    ]);
  });

  it("replace is refused when the first invoice is already confirmed, and nothing changes", async () => {
    const first = (await (await uploadInvoice(testApp, INVOICE, { account, card, cycle: CYCLE_NOV })).json()) as {
      id: string;
    };
    await confirmBatch(testApp, USER_A, [first.id]);
    expect((await callApi(testApp, USER_A, "POST", `/imports/${first.id}/complete`)).status).toBe(200);
    const second = (await (
      await uploadInvoice(testApp, OTHER_INVOICE, { account, card, cycle: CYCLE_NOV })
    ).json()) as {
      id: string;
    };

    const refused = await callApi(testApp, USER_A, "POST", `/imports/${second.id}/conflict`, { resolution: "replace" });

    expect(refused.status).toBe(409);
    expect(await refused.json()).toMatchObject({ error: "conflict-with-confirmed" });
    expect(await statusOf(testApp, first.id)).toBe("confirmed");
    expect(await statusOf(testApp, second.id)).toBe("conflict");
    expect(await countRows(testApp, '"transaction"')).toBe(1);
  });

  it("a line dated outside the cycle is flagged, so the invoice waits for review", async () => {
    const invoice = (await (
      await uploadInvoice(testApp, LINE_AFTER_CYCLE, { account, card, cycle: CYCLE_NOV })
    ).json()) as {
      id: string;
    };

    const [entry] = (await (await confirmBatch(testApp, USER_A, [invoice.id])).json()) as {
      status: string;
      lines: { flagged: boolean }[];
    }[];

    expect(entry?.lines[0]?.flagged).toBe(true);
    expect(entry?.status).toBe("under_review");
    expect((await callApi(testApp, USER_A, "POST", `/imports/${invoice.id}/complete`)).status).toBe(409);
  });

  it("the chat reports the card conflict without calling the model", async () => {
    await uploadInvoice(testApp, INVOICE, { account, card, cycle: CYCLE_NOV });
    const callsBefore = testApp.inference.prompts.length;

    const form = new FormData();
    form.append("file", new File([buildStatementPdf(OTHER_INVOICE)], "fatura.pdf", { type: "application/pdf" }));
    form.append("account_id", account);
    form.append("card_id", card);
    form.append("statement_period", CYCLE_NOV);
    const reply = await testApp.app.request("/assistant/messages", {
      method: "POST",
      headers: { Authorization: `Bearer ${await tokenFor(USER_A)}` },
      body: form,
    });

    expect(await reply.json()).toMatchObject({ reply: expect.stringContaining("tela de revisão") });
    expect(testApp.inference.prompts.length).toBe(callsBefore);
  });
});

async function createCardFor(testApp: TestApp, userId: string, accountId: string, name = "Cartão 1") {
  const response = await callApi(testApp, userId, "POST", "/cards", cardPayload({ name, account_id: accountId }));
  return ((await response.json()) as { id: string }).id;
}

async function uploadInvoice(
  testApp: TestApp,
  lines: readonly string[],
  options: { account: string; card: string; cycle?: string; user?: string },
) {
  const form = new FormData();
  form.append("file", new File([buildStatementPdf(lines)], "fatura.pdf", { type: "application/pdf" }));
  form.append("account_id", options.account);
  form.append("card_id", options.card);
  if (options.cycle !== undefined) form.append("statement_period", options.cycle);
  return testApp.app.request("/imports", {
    method: "POST",
    headers: { Authorization: `Bearer ${await tokenFor(options.user ?? USER_A)}` },
    body: form,
  });
}

async function linesOf(testApp: TestApp, importId: string): Promise<number> {
  const body = (await (await callApi(testApp, USER_A, "GET", `/imports/${importId}`)).json()) as { lines: unknown[] };
  return body.lines.length;
}

async function statusOf(testApp: TestApp, importId: string): Promise<string> {
  const body = (await (await callApi(testApp, USER_A, "GET", `/imports/${importId}`)).json()) as { status: string };
  return body.status;
}

async function postedOf(testApp: TestApp) {
  return testApp.db.query(
    `SELECT card_id, account_id, to_char(statement_period, 'YYYY-MM-DD') AS statement_period, amount::text AS amount FROM "transaction"`,
  );
}
