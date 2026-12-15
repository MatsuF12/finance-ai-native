import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { countRows, createTestApp, USER_A, type TestApp } from "@/app/tests/support/test-app.support";
import { BALANCED_LINES, postAssistantMessage } from "@/app/tests/support/assistant.support";

describe("FS-31: the assistant answers an unknown account as not found", () => {
  let testApp: TestApp;

  beforeEach(async () => {
    testApp = await createTestApp();
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("a statement sent to an account that does not exist is answered 404, not 422, and stores nothing", async () => {
    const response = await postAssistantMessage(testApp, USER_A, { lines: BALANCED_LINES, accountId: randomUUID() });

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "account-not-found", message: "Conta não encontrada." });
    expect(await countRows(testApp, "pdf_import")).toBe(0);
  });
});
