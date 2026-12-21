import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createAssistantTools } from "@/app/assistant/assistant-tools";
import { createInstallmentRepository } from "@/domains/finance";
import { createAccountFor, createTestApp, USER_A, type TestApp } from "@/app/tests/support/test-app.support";
import { BALANCED_LINES, confirmAssistantImport, postAssistantMessage } from "@/app/tests/support/assistant.support";

describe("FS-19: assistant uses function calls, no MCP, no RAG", () => {
  let testApp: TestApp;

  beforeEach(async () => {
    testApp = await createTestApp();
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("a confirmed write goes through a direct call to the finance service, not a server or index", async () => {
    const accountId = await createAccountFor(testApp, USER_A);
    const staged = (await (
      await postAssistantMessage(testApp, USER_A, { lines: BALANCED_LINES, accountId })
    ).json()) as {
      import_id: string;
    };

    const confirmed = await confirmAssistantImport(testApp, USER_A, staged.import_id);

    expect(confirmed.status).toBe(200);
    expect(await confirmed.json()).toMatchObject({ line_count: 1, total: "-80.00" });
  });

  it("a historical question is answered from the stored month, read through a read tool", async () => {
    const accountId = await createAccountFor(testApp, USER_A);
    const staged = (await (
      await postAssistantMessage(testApp, USER_A, { lines: BALANCED_LINES, accountId })
    ).json()) as {
      import_id: string;
    };
    await confirmAssistantImport(testApp, USER_A, staged.import_id);

    await postAssistantMessage(testApp, USER_A, { message: "Quanto gastei em dezembro?" });

    expect(testApp.inference.prompts.at(-1)).toContain("Mês 2026-12-01: gasto total -80.00");
  });

  it("FS-19 negative test: history comes from the read tools only, not an MCP server or retrieval index", () => {
    const { pdfImports, transfers, dashboard, budgets } = testApp.container;
    const tools = createAssistantTools({
      pdfImports,
      transfers,
      dashboard,
      budgets,
      installmentsFor: (userId) => createInstallmentRepository(testApp.db, userId),
      clock: testApp.clock,
    })(USER_A);

    expect(Object.keys(tools.questions).sort()).toEqual(["readCommitments", "readLastConfirmedWrite", "readMonthSummary"]);
  });
});
