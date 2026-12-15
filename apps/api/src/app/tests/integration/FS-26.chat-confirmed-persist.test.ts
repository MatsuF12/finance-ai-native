import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { countRows, createAccountFor, createTestApp, USER_A, type TestApp } from "@/app/tests/support/test-app.support";
import { BALANCED_LINES, confirmAssistantImport, postAssistantMessage } from "@/app/tests/support/assistant.support";

describe("FS-26: PDF import in chat with confirmed persist", () => {
  let testApp: TestApp;
  let accountId: string;

  beforeEach(async () => {
    testApp = await createTestApp();
    accountId = await createAccountFor(testApp, USER_A);
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("a PDF in chat shows a summary and stages the import, but persists no transaction", async () => {
    const response = await postAssistantMessage(testApp, USER_A, { lines: BALANCED_LINES, accountId });

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ reply: "Resumo do modelo.", import_id: expect.any(String) });
    expect(await countRows(testApp, '"transaction"')).toBe(0);
  });

  it("FS-26 negative test: transactions are persisted before the user confirms", async () => {
    await postAssistantMessage(testApp, USER_A, { lines: BALANCED_LINES, accountId });

    expect(await countRows(testApp, '"transaction"')).toBe(0);
    expect(await countRows(testApp, "pdf_import")).toBe(1);
  });

  it("only the user's confirmation persists the transactions", async () => {
    const staged = (await (
      await postAssistantMessage(testApp, USER_A, { lines: BALANCED_LINES, accountId })
    ).json()) as {
      import_id: string;
    };

    const confirmed = await confirmAssistantImport(testApp, USER_A, staged.import_id);

    expect(confirmed.status).toBe(200);
    expect(await confirmed.json()).toMatchObject({ import_id: staged.import_id });
    expect(await countRows(testApp, '"transaction"')).toBe(1);
  });
});
