import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { postAssistantMessage } from "@/app/tests/support/assistant.support";
import { stageAndConfirm, uploadStatement } from "@/app/tests/support/statement-pdf.support";
import {
  callApi,
  countRows,
  createAccountFor,
  createTestApp,
  USER_A,
  type TestApp,
} from "@/app/tests/support/test-app.support";

const FIRST = ["05/11/2026 PADARIA CENTRAL -42,50", "Total da fatura -42,50"];
const SECOND = ["05/11/2026 MERCADO CENTRAL -10,00", "Total da fatura -10,00"];
const OTHER_PERIOD = ["12/11/2026 POSTO SHELL -80,00", "Total da fatura -80,00"];

describe("FS-28 layer 1: a different statement for the same account and period is a conflict", () => {
  let testApp: TestApp;
  let account: string;

  beforeEach(async () => {
    testApp = await createTestApp();
    account = await createAccountFor(testApp, USER_A, "Conta corrente");
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("FS-28 negative test: the second statement waits in conflict and writes no transaction", async () => {
    const first = await stageAndConfirm(testApp, USER_A, FIRST, account);
    const second = await stageAndConfirm(testApp, USER_A, SECOND, account);

    expect(first.status).toBe("under_review");
    expect(second.status).toBe("conflict");
    expect((await callApi(testApp, USER_A, "POST", `/imports/${second.id}/complete`)).status).toBe(409);
    expect(await countRows(testApp, '"transaction"')).toBe(0);
  });

  it("keep_existing discards the new statement and leaves the first one for review", async () => {
    const first = await stageAndConfirm(testApp, USER_A, FIRST, account);
    const second = await stageAndConfirm(testApp, USER_A, SECOND, account);

    const resolved = await callApi(testApp, USER_A, "POST", `/imports/${second.id}/conflict`, {
      resolution: "keep_existing",
    });

    expect(resolved.status).toBe(200);
    expect(await resolved.json()).toMatchObject({ status: "discarded" });
    expect(await statusOf(testApp, first.id)).toBe("under_review");
  });

  it("replace discards the first statement and posts only the replacing one", async () => {
    const first = await stageAndConfirm(testApp, USER_A, FIRST, account);
    const second = await stageAndConfirm(testApp, USER_A, SECOND, account);

    const resolved = await callApi(testApp, USER_A, "POST", `/imports/${second.id}/conflict`, {
      resolution: "replace",
    });
    expect(await resolved.json()).toMatchObject({ status: "under_review" });
    expect(await statusOf(testApp, first.id)).toBe("discarded");

    expect((await callApi(testApp, USER_A, "POST", `/imports/${second.id}/complete`)).status).toBe(200);
    expect(await countRows(testApp, '"transaction"')).toBe(1);
  });

  it("replace is refused when the first statement is already confirmed, and nothing changes", async () => {
    const first = await stageAndConfirm(testApp, USER_A, FIRST, account);
    const second = await stageAndConfirm(testApp, USER_A, SECOND, account);
    expect((await callApi(testApp, USER_A, "POST", `/imports/${first.id}/complete`)).status).toBe(200);

    const refused = await callApi(testApp, USER_A, "POST", `/imports/${second.id}/conflict`, { resolution: "replace" });

    expect(refused.status).toBe(409);
    expect(await refused.json()).toMatchObject({ error: "conflict-with-confirmed" });
    expect(await statusOf(testApp, first.id)).toBe("confirmed");
    expect(await statusOf(testApp, second.id)).toBe("conflict");
  });

  it("a statement of another period is not a conflict", async () => {
    await stageAndConfirm(testApp, USER_A, FIRST, account);

    const other = await stageAndConfirm(testApp, USER_A, OTHER_PERIOD, account);

    expect(other.status).toBe("under_review");
  });

  it("the chat reports the conflict without calling the model, and sends the user to review", async () => {
    await stageAndConfirm(testApp, USER_A, FIRST, account);
    const callsBefore = testApp.inference.prompts.length;

    const response = await postAssistantMessage(testApp, USER_A, { lines: SECOND, accountId: account });

    expect(await response.json()).toMatchObject({ reply: expect.stringContaining("tela de revisão") });
    expect(testApp.inference.prompts.length).toBe(callsBefore);
  });

  it("the uploaded file itself is accepted: the conflict is decided at extraction, not at upload", async () => {
    await stageAndConfirm(testApp, USER_A, FIRST, account);

    const uploaded = await uploadStatement(testApp, USER_A, SECOND, account);

    expect(uploaded.status).toBe(201);
  });
});

async function statusOf(testApp: TestApp, importId: string): Promise<string> {
  const body = (await (await callApi(testApp, USER_A, "GET", `/imports/${importId}`)).json()) as { status: string };
  return body.status;
}
