import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createFakeInference, createHangingInference, type FakeInference } from "@/app/tests/support/inference.support";
import { postAssistantMessage } from "@/app/tests/support/assistant.support";
import { callApi, createTestApp, tokenFor, USER_A, USER_B, type TestApp } from "@/app/tests/support/test-app.support";

interface SseEvent {
  event: string;
  data: Record<string, unknown>;
}

async function streamMessage(
  testApp: TestApp,
  userId: string,
  fields: { message?: string; conversationId?: string } = {},
): Promise<Response> {
  const form = new FormData();
  form.append("message", fields.message ?? "");
  if (fields.conversationId) form.append("conversation_id", fields.conversationId);
  return testApp.app.request("/assistant/messages/stream", {
    method: "POST",
    headers: { Authorization: `Bearer ${await tokenFor(userId)}` },
    body: form,
  });
}

async function readEvents(response: Response): Promise<SseEvent[]> {
  const text = await response.text();
  return text
    .split("\n\n")
    .filter((block) => block.trim() !== "")
    .map((block) => {
      const lines = block.split("\n");
      const event = lines.find((line) => line.startsWith("event: "))?.slice("event: ".length) ?? "";
      const data = lines
        .filter((line) => line.startsWith("data: "))
        .map((line) => line.slice("data: ".length))
        .join("\n");
      return { event, data: JSON.parse(data) as Record<string, unknown> };
    });
}

describe("assistant stream", () => {
  let testApp: TestApp;

  beforeEach(async () => {
    testApp = await createTestApp({ inference: createFakeInference() });
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("emits status, then deltas, then done with the final message, in order", async () => {
    const response = await streamMessage(testApp, USER_A, { message: "Quanto gastei?" });
    const events = await readEvents(response);

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/event-stream");
    expect(events[0]).toEqual({ event: "status", data: { stage: "thinking" } });
    const deltas = events.filter((item) => item.event === "delta");
    expect(deltas.length).toBeGreaterThan(1);
    expect(deltas.map((item) => item.data.text).join("")).toBe("Resumo do modelo.");
    const last = events.at(-1);
    expect(last?.event).toBe("done");
    expect(last?.data).toMatchObject({ reply: "Resumo do modelo.", import_id: null });
    expect(events.slice(1, -1).every((item) => item.event === "delta")).toBe(true);
  });

  it("sends a delta to the client while the model is still generating", async () => {
    let finish: () => void = () => undefined;
    const release = new Promise<void>((resolve) => (finish = resolve));
    const gated: FakeInference = {
      prompts: [],
      calls: [],
      async generate(_messages, _tools, _signal, onDelta) {
        onDelta?.("Olá ");
        await release;
        onDelta?.("mundo.");
        return { ok: true, value: { kind: "text", text: "Olá mundo." } };
      },
    };
    testApp = await createTestApp({ inference: gated });
    const response = await streamMessage(testApp, USER_A, { message: "Oi" });
    const body = response.body;
    if (body === null) throw new Error("stream sem corpo");
    const reader = body.pipeThrough(new TextDecoderStream()).getReader();
    let seen = "";
    while (!seen.includes('"text":"Olá "')) {
      const chunk = await reader.read();
      if (chunk.done) break;
      seen += chunk.value;
    }

    expect(seen).toContain('"text":"Olá "');
    expect(seen).not.toContain("event: done");
    finish();
    for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) seen += chunk.value;
    expect(seen.indexOf('"text":"Olá "')).toBeLessThan(seen.indexOf('"text":"mundo."'));
  });

  it("saves the exchange and returns the conversation id in done", async () => {
    const response = await streamMessage(testApp, USER_A, { message: "Quanto gastei em dezembro?" });
    const done = (await readEvents(response)).at(-1);
    const listed = (await (await callApi(testApp, USER_A, "GET", "/assistant/conversations")).json()) as {
      conversations: { id: string }[];
    };

    expect(done?.event).toBe("done");
    expect(listed.conversations.map((item) => item.id)).toEqual([done?.data.conversation_id]);
  });

  it("emits a tool status when a read tool runs", async () => {
    testApp = await createTestApp({
      inference: createFakeInference([
        {
          ok: true,
          value: { kind: "tool_calls", toolCalls: [{ id: "t1", name: "read_month_summary", arguments: "{}" }] },
        },
      ]),
    });
    const response = await streamMessage(testApp, USER_A, { message: "Quanto gastei?" });
    const stages = (await readEvents(response))
      .filter((item) => item.event === "status")
      .map((item) => item.data.stage);

    expect(stages).toEqual(["thinking", "tool"]);
  });

  it("emits error with a pt-BR message and saves nothing when inference fails", async () => {
    testApp = await createTestApp({
      inference: createFakeInference([{ ok: false, error: "quota-exhausted" }]),
    });
    const response = await streamMessage(testApp, USER_A, { message: "Quanto gastei?" });
    const events = await readEvents(response);
    const listed = (await (await callApi(testApp, USER_A, "GET", "/assistant/conversations")).json()) as {
      conversations: unknown[];
    };

    expect(events.map((item) => item.event)).toEqual(["status", "error"]);
    expect(events[1]?.data).toEqual({
      code: "quota-exhausted",
      message: "Limite de uso da IA atingido. Tente mais tarde.",
    });
    expect(listed.conversations).toEqual([]);
  });

  it("does not continue a conversation of user A for user B", async () => {
    const started = (await (await postAssistantMessage(testApp, USER_A, { message: "Dado sigiloso" })).json()) as {
      conversation_id: string;
    };

    const response = await streamMessage(testApp, USER_B, {
      message: "oi",
      conversationId: started.conversation_id,
    });
    const events = await readEvents(response);

    expect(events.some((item) => item.event === "delta" || item.event === "done")).toBe(false);
    expect(events.at(-1)).toEqual({
      event: "error",
      data: { code: "conversation-not-found", message: "Conversa não encontrada." },
    });
  });

  it("stops the model when the client disconnects during generation", async () => {
    const hanging = createHangingInference();
    testApp = await createTestApp({ inference: hanging.port });
    const controller = new AbortController();
    const form = new FormData();
    form.append("message", "Quanto gastei?");
    const response = await testApp.app.request("/assistant/messages/stream", {
      method: "POST",
      headers: { Authorization: `Bearer ${await tokenFor(USER_A)}` },
      body: form,
      signal: controller.signal,
    });
    const body = response.text().catch(() => "");

    await hanging.started;
    controller.abort();
    await body;

    expect(hanging.signals[0]?.aborted).toBe(true);
  });

  it("answers 429 before the stream starts after 20 messages in a minute", async () => {
    for (let attempt = 0; attempt < 20; attempt++) {
      await (await streamMessage(testApp, USER_A, { message: "Quanto gastei?" })).text();
    }

    const blocked = await streamMessage(testApp, USER_A, { message: "Quanto gastei?" });

    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("content-type")).not.toContain("text/event-stream");
    expect(await blocked.json()).toMatchObject({ error: "rate-limited" });
  });
});
