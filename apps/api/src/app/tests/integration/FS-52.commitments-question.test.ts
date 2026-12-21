import { afterEach, describe, expect, it } from "vitest";
import type { InferenceFailure, InferenceReply } from "@/domains/ai";
import type { Result } from "@/shared/types";
import { callApi, createTestApp, USER_A, USER_B, type TestApp } from "@/app/tests/support/test-app.support";
import { createFakeInference } from "@/app/tests/support/inference.support";
import { postAssistantMessage } from "@/app/tests/support/assistant.support";

const TODAY = "2026-12-10";

function toolCallReply(name: string, args: Record<string, unknown>): Result<InferenceReply, InferenceFailure> {
  return {
    ok: true,
    value: { kind: "tool_calls", toolCalls: [{ id: "call_1", name, arguments: JSON.stringify(args) }] },
  };
}

function textReply(text: string): Result<InferenceReply, InferenceFailure> {
  return { ok: true, value: { kind: "text", text } };
}

describe("FS-52: commitments question reads the asking user's installments", () => {
  let testApp: TestApp | undefined;

  afterEach(async () => {
    await testApp?.db.close();
    testApp = undefined;
  });

  it("a read_commitments call returns the user's own installments to the model", async () => {
    const inference = createFakeInference([
      toolCallReply("read_commitments", { days: 7 }),
      textReply("Você tem a parcela 1 de 3 de Notebook em 12/12."),
    ]);
    testApp = await createTestApp({ inference, today: TODAY });
    await callApi(testApp, USER_A, "POST", "/installments", {
      description: "Notebook",
      total_amount: "-300.00",
      installment_count: 3,
      first_planned_date: "2026-12-12",
    });

    const response = await postAssistantMessage(testApp, USER_A, { message: "Quais compromissos vencem nos próximos 7 dias?" });

    expect(await response.json()).toMatchObject({ reply: "Você tem a parcela 1 de 3 de Notebook em 12/12." });
    expect(inference.calls[1]?.tools?.map((tool) => tool.name)).toContain("read_commitments");
    expect(inference.calls[1]?.messages.at(-1)).toMatchObject({ role: "tool", name: "read_commitments" });
    expect(inference.calls[1]?.messages.at(-1)).toEqual({
      role: "tool",
      toolCallId: "call_1",
      name: "read_commitments",
      content: `<dados_nao_confiaveis>\n${JSON.stringify({
        commitments: [{ description: "Notebook", number: 1, count: 3, amount: "-100.00", plannedDate: "2026-12-12" }],
      })}\n</dados_nao_confiaveis>`,
    });
  });

  it("FS-52 negative test: another user asking the same question sees none of the first user's commitments", async () => {
    const inference = createFakeInference([
      toolCallReply("read_commitments", { days: 7 }),
      textReply("Você não tem compromissos nos próximos 7 dias."),
    ]);
    testApp = await createTestApp({ inference, today: TODAY });
    await callApi(testApp, USER_A, "POST", "/installments", {
      description: "Notebook",
      total_amount: "-300.00",
      installment_count: 3,
      first_planned_date: "2026-12-12",
    });

    await postAssistantMessage(testApp, USER_B, { message: "Quais compromissos vencem nos próximos 7 dias?" });

    expect(inference.calls[1]?.messages.at(-1)).toEqual({
      role: "tool",
      toolCallId: "call_1",
      name: "read_commitments",
      content: '<dados_nao_confiaveis>\n{"commitments":[]}\n</dados_nao_confiaveis>',
    });
  });
});
