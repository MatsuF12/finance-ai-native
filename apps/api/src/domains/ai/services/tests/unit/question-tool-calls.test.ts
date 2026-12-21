import { describe, expect, it, vi } from "vitest";
import type { QuestionTools } from "@/domains/ai/ports/assistant-tools.port";
import {
  createQuestionRegistry,
  questionToolSpecs,
  runQuestionToolCall,
} from "@/domains/ai/services/question-tool-calls";
import { allowlistRequestFor } from "@/domains/ai/conversation/conversation-state";
import { createCardIntentTool } from "@/domains/ai/conversation/card-intent.tool";
import { createToolRegistry } from "@/domains/ai/tools";

const MONTH = { competenceMonth: "2026-12-01", monthTotal: "-80.00", spendLeft: "920.00" };
const CTX = { userId: "user-a", conversationId: null };
const QUESTION_REQUEST = allowlistRequestFor({ mode: "question", pendingAction: null }, "owner");
const COMMITMENT = { description: "Notebook", number: 1, count: 3, amount: "-100.00", plannedDate: "2026-12-12" };
const ALWAYS_OWNED = async () => true;

function tools(): QuestionTools {
  return {
    readMonthSummary: vi.fn(async () => MONTH),
    readLastConfirmedWrite: vi.fn(async () => null),
    readCommitments: vi.fn(async () => [COMMITMENT]),
  };
}

describe("question tool calls", () => {
  it("exposes only the read tools in the question context, with snake_case names", () => {
    const registry = createQuestionRegistry(tools());

    expect(questionToolSpecs(registry, QUESTION_REQUEST).map((spec) => spec.name)).toEqual([
      "read_month_summary",
      "read_last_confirmed_write",
      "read_commitments",
    ]);
  });

  it("runs a read tool and returns its JSON value", async () => {
    const port = tools();
    const registry = createQuestionRegistry(port);

    const content = await runQuestionToolCall(registry, QUESTION_REQUEST, CTX, {
      id: "call_1",
      name: "read_month_summary",
      arguments: "{}",
    });

    expect(JSON.parse(content)).toEqual(MONTH);
    expect(port.readMonthSummary).toHaveBeenCalledTimes(1);
  });

  it("returns invalid-arguments for extra fields and does not run the tool", async () => {
    const port = tools();
    const registry = createQuestionRegistry(port);

    const content = await runQuestionToolCall(registry, QUESTION_REQUEST, CTX, {
      id: "call_1",
      name: "read_month_summary",
      arguments: '{"user_id":"user-b"}',
    });

    expect(content).toBe('{"error":"invalid-arguments"}');
    expect(port.readMonthSummary).not.toHaveBeenCalled();
  });

  it("returns unknown-tool for a name nobody registered", async () => {
    const content = await runQuestionToolCall(createQuestionRegistry(tools()), QUESTION_REQUEST, CTX, {
      id: "call_1",
      name: "persistConfirmedImport",
      arguments: "{}",
    });

    expect(content).toBe('{"error":"unknown-tool"}');
  });

  it("returns tool-not-allowed for a write tool outside the conversation context", async () => {
    const registry = createQuestionRegistry(tools());
    registry.register(createCardIntentTool(ALWAYS_OWNED));

    const content = await runQuestionToolCall(registry, QUESTION_REQUEST, CTX, {
      id: "call_1",
      name: "create_card",
      arguments: "{}",
    });

    expect(content).toBe('{"error":"tool-not-allowed"}');
  });

  it("does not offer or run write tools while another action is pending", () => {
    const registry = createToolRegistry();
    registry.register(createCardIntentTool(ALWAYS_OWNED));
    const pending = allowlistRequestFor({ mode: "conversation", pendingAction: { tool: "edit_card" } }, "owner");

    expect(questionToolSpecs(registry, pending)).toEqual([]);
  });

  it("read_commitments passes the context user and the parsed window to the port", async () => {
    const port = tools();
    const registry = createQuestionRegistry(port);

    const content = await runQuestionToolCall(registry, QUESTION_REQUEST, CTX, {
      id: "call_1",
      name: "read_commitments",
      arguments: '{"days":7}',
    });

    expect(JSON.parse(content)).toEqual({ commitments: [COMMITMENT] });
    expect(port.readCommitments).toHaveBeenCalledWith("user-a", { days: 7 });
  });

  it.each([
    ['{"days":0}'],
    ['{"days":32}'],
    ['{"days":7,"from":"2026-12-01"}'],
    ['{"from":"2026-12-10"}'],
    ['{"from":"2026-12-10","until":"2026-12-01"}'],
    ['{"from":"2026-12-1","until":"2026-12-10"}'],
    ['{"days":7,"user_id":"user-b"}'],
  ])("read_commitments rejects the invalid window %s without running", async (args) => {
    const port = tools();

    const content = await runQuestionToolCall(createQuestionRegistry(port), QUESTION_REQUEST, CTX, {
      id: "call_1",
      name: "read_commitments",
      arguments: args,
    });

    expect(content).toBe('{"error":"invalid-arguments"}');
    expect(port.readCommitments).not.toHaveBeenCalled();
  });

  it("every question tool rejects an extra field and runs nothing", async () => {
    const port = tools();
    const registry = createQuestionRegistry(port);
    const withExtra: Record<string, string> = {
      read_month_summary: '{"extra":1}',
      read_last_confirmed_write: '{"extra":1}',
      read_commitments: '{"days":7,"extra":1}',
    };

    for (const tool of registry.list()) {
      const content = await runQuestionToolCall(registry, QUESTION_REQUEST, CTX, {
        id: "call_1",
        name: tool.name,
        arguments: withExtra[tool.name] ?? "{}",
      });
      expect(content, tool.name).toBe('{"error":"invalid-arguments"}');
    }
    expect(port.readMonthSummary).not.toHaveBeenCalled();
    expect(port.readCommitments).not.toHaveBeenCalled();
  });
});
