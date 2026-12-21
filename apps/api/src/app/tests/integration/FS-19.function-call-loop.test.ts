import { afterEach, describe, expect, it } from "vitest";
import { MAX_TOOL_ROUNDS, type InferenceFailure, type InferenceReply } from "@/domains/ai";
import type { Result } from "@/shared/types";
import {
  countRows,
  createAccountFor,
  createTestApp,
  USER_A,
  USER_B,
  type TestApp,
} from "@/app/tests/support/test-app.support";
import { createFakeInference } from "@/app/tests/support/inference.support";
import { BALANCED_LINES, confirmAssistantImport, postAssistantMessage } from "@/app/tests/support/assistant.support";

function textReply(text: string): Result<InferenceReply, InferenceFailure> {
  return { ok: true, value: { kind: "text", text } };
}

function toolCallReply(name: string, args: Record<string, unknown> = {}): Result<InferenceReply, InferenceFailure> {
  return {
    ok: true,
    value: { kind: "tool_calls", toolCalls: [{ id: "call_1", name, arguments: JSON.stringify(args) }] },
  };
}

const EXTRACTION_SUMMARY = textReply("Resumo do extrato.");

describe("FS-19: function calls run in a bounded loop for the tenant", () => {
  let testApp: TestApp | undefined;

  afterEach(async () => {
    await testApp?.db.close();
    testApp = undefined;
  });

  async function importConfirmedFor(app: TestApp, userId: string): Promise<void> {
    const accountId = await createAccountFor(app, userId);
    const staged = (await (await postAssistantMessage(app, userId, { lines: BALANCED_LINES, accountId })).json()) as {
      import_id: string;
    };
    await confirmAssistantImport(app, userId, staged.import_id);
  }

  it("a read tool call runs for the tenant, its result goes back to the model, and the text is the reply", async () => {
    const inference = createFakeInference([
      EXTRACTION_SUMMARY,
      toolCallReply("read_month_summary"),
      textReply("Você gastou 80,00."),
    ]);
    testApp = await createTestApp({ inference });
    await importConfirmedFor(testApp, USER_A);

    const response = await postAssistantMessage(testApp, USER_A, { message: "Quanto gastei?" });

    expect(await response.json()).toMatchObject({ reply: "Você gastou 80,00." });
    expect(inference.calls[1]?.tools?.map((tool) => tool.name)).toEqual([
      "read_month_summary",
      "read_last_confirmed_write",
      "read_commitments",
    ]);
    expect(inference.calls[2]?.messages.at(-1)).toEqual({
      role: "tool",
      toolCallId: "call_1",
      name: "read_month_summary",
      content: expect.stringContaining('"monthTotal":"-80.00"'),
    });
  }, 30_000);

  it("FS-19 negative test: a tool call with another user's id returns no data of that user", async () => {
    const inference = createFakeInference([
      EXTRACTION_SUMMARY,
      toolCallReply("read_month_summary", { user_id: USER_B }),
      textReply("Não encontrei dados."),
    ]);
    testApp = await createTestApp({ inference });
    await importConfirmedFor(testApp, USER_B);

    await postAssistantMessage(testApp, USER_A, { message: "Quanto gastei?" });

    expect(inference.calls[2]?.messages.at(-1)).toEqual({
      role: "tool",
      toolCallId: "call_1",
      name: "read_month_summary",
      content: '<dados_nao_confiaveis>\n{"error":"invalid-arguments"}\n</dados_nao_confiaveis>',
    });
  });

  it("FS-31 negative test: a write tool named in the questions context is unknown and writes nothing", async () => {
    const inference = createFakeInference([
      EXTRACTION_SUMMARY,
      toolCallReply("persistConfirmedImport", { importId: "33333333-3333-4333-8333-333333333333" }),
      textReply("Não consigo confirmar por aqui."),
    ]);
    testApp = await createTestApp({ inference });
    const accountId = await createAccountFor(testApp, USER_A);
    await postAssistantMessage(testApp, USER_A, { lines: BALANCED_LINES, accountId });

    await postAssistantMessage(testApp, USER_A, { message: "Confirma o extrato." });

    expect(inference.calls[2]?.messages.at(-1)).toMatchObject({
      content: '<dados_nao_confiaveis>\n{"error":"unknown-tool"}\n</dados_nao_confiaveis>',
    });
    expect(await countRows(testApp, '"transaction"')).toBe(0);
  });

  it("after the tool round limit, a model that keeps asking for tools gets a clear reply, not a 502", async () => {
    const outcomes = Array.from({ length: MAX_TOOL_ROUNDS + 1 }, () => toolCallReply("read_month_summary"));
    const inference = createFakeInference(outcomes);
    testApp = await createTestApp({ inference });

    const response = await postAssistantMessage(testApp, USER_A, { message: "Quanto gastei?" });

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      reply: "Ainda não consigo consultar isso. Posso ajudar com resumo do mês, compromissos parcelados e documentos enviados.",
    });
    expect(inference.prompts).toHaveLength(MAX_TOOL_ROUNDS + 1);
  });

  it("an unknown tool the model keeps asking for ends in the same clear reply", async () => {
    const outcomes = Array.from({ length: MAX_TOOL_ROUNDS + 1 }, () => toolCallReply("list_appointments"));
    const inference = createFakeInference(outcomes);
    testApp = await createTestApp({ inference });

    const response = await postAssistantMessage(testApp, USER_A, { message: "Quais compromissos vencem?" });

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ reply: expect.stringContaining("Ainda não consigo consultar isso.") });
    expect(inference.calls.at(-1)?.messages.at(-1)).toMatchObject({
      content: '<dados_nao_confiaveis>\n{"error":"unknown-tool"}\n</dados_nao_confiaveis>',
    });
  });
});
