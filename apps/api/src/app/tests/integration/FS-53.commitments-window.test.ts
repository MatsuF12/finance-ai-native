import { afterEach, describe, expect, it } from "vitest";
import type { InferenceFailure, InferenceReply } from "@/domains/ai";
import type { Result } from "@/shared/types";
import { callApi, createTestApp, USER_A, USER_B, type TestApp } from "@/app/tests/support/test-app.support";
import { createFakeInference } from "@/app/tests/support/inference.support";
import { postAssistantMessage } from "@/app/tests/support/assistant.support";

const TODAY = "2026-12-21";

function toolCallReply(name: string, args: Record<string, unknown>): Result<InferenceReply, InferenceFailure> {
  return {
    ok: true,
    value: { kind: "tool_calls", toolCalls: [{ id: "call_1", name, arguments: JSON.stringify(args) }] },
  };
}

function textReply(text: string): Result<InferenceReply, InferenceFailure> {
  return { ok: true, value: { kind: "text", text } };
}

function toolContent(commitments: unknown[]): string {
  return `<dados_nao_confiaveis>\n${JSON.stringify({ commitments })}\n</dados_nao_confiaveis>`;
}

function lastToolContent(inference: { calls: { messages: { role: string; content?: string }[] }[] }): string | undefined {
  return inference.calls[1]?.messages.at(-1)?.content;
}

describe("FS-53: commitments window reads the same installments as the screen", () => {
  let testApp: TestApp | undefined;

  afterEach(async () => {
    await testApp?.db.close();
    testApp = undefined;
  });

  it("a recurring Netflix commitment due in 6 days is returned by read_commitments", async () => {
    const inference = createFakeInference([
      toolCallReply("read_commitments", { days: 7 }),
      textReply("Netflix vence em 27/12."),
    ]);
    testApp = await createTestApp({ inference, today: TODAY });
    await callApi(testApp, USER_A, "POST", "/installments", {
      description: "Netflix",
      total_amount: "-55.90",
      installment_count: 1,
      first_planned_date: "2026-12-27",
      kind: "recurring",
    });

    await postAssistantMessage(testApp, USER_A, { message: "Quais compromissos vencem nos próximos 7 dias?" });

    expect(inference.calls[1]?.messages.at(-1)).toEqual({
      role: "tool",
      toolCallId: "call_1",
      name: "read_commitments",
      content: toolContent([{ description: "Netflix", number: 1, count: 1, amount: "-55.90", plannedDate: "2026-12-27" }]),
    });
  });

  it("a paid installment does not come back", async () => {
    const inference = createFakeInference([
      toolCallReply("read_commitments", { days: 7 }),
      textReply("Nada pendente."),
    ]);
    testApp = await createTestApp({ inference, today: TODAY });
    await callApi(testApp, USER_A, "POST", "/installments", {
      description: "Netflix",
      total_amount: "-55.90",
      installment_count: 1,
      first_planned_date: "2026-12-27",
      kind: "recurring",
    });
    await testApp.db.query(`UPDATE installment SET status = 'paid', actual_date = '2026-12-20' WHERE user_id = $1`, [USER_A]);

    await postAssistantMessage(testApp, USER_A, { message: "Quais compromissos vencem nos próximos 7 dias?" });

    expect(lastToolContent(inference)).toBe(toolContent([]));
  });

  it("an overdue installment does not come back", async () => {
    const inference = createFakeInference([
      toolCallReply("read_commitments", { days: 7 }),
      textReply("Nada pendente."),
    ]);
    testApp = await createTestApp({ inference, today: TODAY });
    await callApi(testApp, USER_A, "POST", "/installments", {
      description: "Academia",
      total_amount: "-120.00",
      installment_count: 1,
      first_planned_date: "2026-12-15",
      kind: "recurring",
    });

    await postAssistantMessage(testApp, USER_A, { message: "Quais compromissos vencem nos próximos 7 dias?" });

    expect(lastToolContent(inference)).toBe(toolContent([]));
  });

  it("read_month_summary uses the budget period that starts on the configured day", async () => {
    const inference = createFakeInference([
      toolCallReply("read_month_summary", {}),
      textReply("Resumo do período."),
    ]);
    testApp = await createTestApp({ inference, today: "2026-12-03" });
    await callApi(testApp, USER_A, "PUT", "/budget/period", { start_day: 5 });

    await postAssistantMessage(testApp, USER_A, { message: "Quanto gastei este mês?" });

    expect(lastToolContent(inference)).toContain('"competenceMonth":"2026-11-01"');
  });

  it("the question prompt carries the month totals only, so commitments must come from read_commitments", async () => {
    const inference = createFakeInference([textReply("Resumo do mês.")]);
    testApp = await createTestApp({ inference, today: TODAY });
    await callApi(testApp, USER_A, "POST", "/installments", {
      description: "Netflix",
      total_amount: "-55.90",
      installment_count: 1,
      first_planned_date: "2026-12-27",
      kind: "recurring",
    });

    await postAssistantMessage(testApp, USER_A, { message: "Faça um resumo do mês com os compromissos." });

    expect(inference.prompts.at(-1)).toContain("Mês 2026-12-01: gasto total");
    expect(inference.prompts.at(-1)).not.toContain("Netflix");
  });

  it("the question instruction tells the model to consult read_commitments for commitments", async () => {
    const inference = createFakeInference([textReply("Resumo do mês.")]);
    testApp = await createTestApp({ inference, today: TODAY });

    await postAssistantMessage(testApp, USER_A, { message: "Faça um resumo do mês com os compromissos." });

    expect(inference.calls[0]?.messages[0]).toMatchObject({ role: "system" });
    expect(String((inference.calls[0]?.messages[0] as { content?: string }).content)).toContain("read_commitments");
  });

  it("another user does not see the Netflix commitment", async () => {
    const inference = createFakeInference([
      toolCallReply("read_commitments", { days: 7 }),
      textReply("Nada pendente."),
    ]);
    testApp = await createTestApp({ inference, today: TODAY });
    await callApi(testApp, USER_A, "POST", "/installments", {
      description: "Netflix",
      total_amount: "-55.90",
      installment_count: 1,
      first_planned_date: "2026-12-27",
      kind: "recurring",
    });

    await postAssistantMessage(testApp, USER_B, { message: "Quais compromissos vencem nos próximos 7 dias?" });

    expect(lastToolContent(inference)).toBe(toolContent([]));
  });
});
