import { afterEach, describe, expect, it, vi } from "vitest";
import worker from "@/app";
import type { InferRequest } from "@/domains/ai";
import type { Env } from "@/shared";
import { createInferenceProvider } from "@/app/inference/inference-provider.factory";
import {
  TEST_WORKER_SECRET,
  createEnv,
  createFakeAi,
  createFakeFetch,
  promptBody,
} from "@/app/tests/support/fakes.support";

const PRODUCTION_MODEL = "@cf/zai-org/glm-4.7-flash";
const OLLAMA_URL = "http://ollama.test:11434";
const READ_TOOL = {
  name: "readMonthSummary",
  description: "Resumo do mês de competência.",
  parameters: { type: "object", properties: {}, additionalProperties: false },
};
const TOOL_CALL_OUTPUT = {
  choices: [
    {
      message: {
        content: null,
        tool_calls: [{ id: "call_1", type: "function", function: { name: "readMonthSummary", arguments: "{}" } }],
      },
    },
  ],
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("FS-19 function calls in the worker", () => {
  it("Workers AI receives the tools and answers with the tool calls", async () => {
    const ai = createFakeAi(TOOL_CALL_OUTPUT);
    const request: InferRequest = { ...promptBody("Quanto gastei?"), tools: [READ_TOOL] };
    const env: Env = createEnv({
      AI: ai,
      ENVIRONMENT: "production",
      WORKERS_AI_MODEL: PRODUCTION_MODEL,
      WORKER_SHARED_SECRET: TEST_WORKER_SECRET,
    });

    const response = await worker.fetch(
      new Request("https://worker.test/infer", {
        method: "POST",
        headers: { "content-type": "application/json", "x-worker-secret": TEST_WORKER_SECRET },
        body: JSON.stringify(request),
      }),
      env,
    );

    expect(await response.json()).toEqual({ toolCalls: [{ id: "call_1", name: "readMonthSummary", arguments: "{}" }] });
    expect(ai.calls[0]?.input.tools).toEqual([{ type: "function", function: READ_TOOL }]);
  });

  it("a tool result goes back to Workers AI as a tool message with the call id", async () => {
    const ai = createFakeAi();
    const request: InferRequest = {
      messages: [
        { role: "user", content: "Quanto gastei?" },
        { role: "assistant", toolCalls: [{ id: "call_1", name: "readMonthSummary", arguments: "{}" }] },
        { role: "tool", toolCallId: "call_1", name: "readMonthSummary", content: '{"monthTotal":"-80.00"}' },
      ],
    };
    const provider = createInferenceProvider(
      createEnv({ AI: ai, ENVIRONMENT: "production", WORKERS_AI_MODEL: PRODUCTION_MODEL }),
    );

    await provider.generate(request);

    expect(ai.calls[0]?.input.messages.slice(1)).toEqual([
      {
        role: "assistant",
        content: "",
        tool_calls: [{ id: "call_1", type: "function", function: { name: "readMonthSummary", arguments: "{}" } }],
      },
      { role: "tool", tool_call_id: "call_1", name: "readMonthSummary", content: '{"monthTotal":"-80.00"}' },
    ]);
  });

  it("development: Ollama gets the tools on /api/chat and returns its tool calls", async () => {
    const { calls, fakeFetch } = createFakeFetch({
      message: { content: "", tool_calls: [{ function: { name: "readMonthSummary", arguments: {} } }] },
    });
    vi.stubGlobal("fetch", fakeFetch);
    const provider = createInferenceProvider(createEnv({ ENVIRONMENT: "development", OLLAMA_BASE_URL: OLLAMA_URL }));

    const response = await provider.generate({ ...promptBody("Quanto gastei?"), tools: [READ_TOOL] });

    expect(response).toEqual({ toolCalls: [{ id: "call_0", name: "readMonthSummary", arguments: "{}" }] });
    expect(calls[0]?.url).toBe(`${OLLAMA_URL}/api/chat`);
    expect(calls[0]?.body).toMatchObject({ tools: [{ type: "function", function: READ_TOOL }] });
  });
});
