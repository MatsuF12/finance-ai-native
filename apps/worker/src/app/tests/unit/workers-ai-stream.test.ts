import { describe, expect, it } from "vitest";
import { QuotaExhaustedError } from "@/domains/ai";
import { WorkersAiProvider } from "@/infra";
import { handleInferStream } from "@/app/routes/infer.route";
import { createFakeAi, createQuotaExhaustedAi, promptBody } from "@/app/tests/support/fakes.support";

const MODEL = "@cf/zai-org/glm-4.7-flash";
const encoder = new TextEncoder();

function sse(chunk: unknown): string {
  return `data: ${JSON.stringify(chunk)}\n\n`;
}

function textChunk(content: string): string {
  return sse({ choices: [{ delta: { content } }] });
}

function streamOf(chunks: string[], finish: "close" | "error" = "close"): ReadableStream<Uint8Array> {
  const queue = [...chunks];
  return new ReadableStream<Uint8Array>({
    pull(controller) {
      const next = queue.shift();
      if (next !== undefined) {
        controller.enqueue(encoder.encode(next));
        return;
      }
      if (finish === "close") controller.close();
      else controller.error(new Error("connection reset"));
    },
  });
}

function readLines(response: Response): Promise<unknown[]> {
  return response.text().then((text) =>
    text
      .split("\n")
      .filter((line) => line !== "")
      .map((line) => JSON.parse(line) as unknown),
  );
}

describe("WorkersAiProvider streaming", () => {
  it("reports each content delta as it arrives and returns the joined text", async () => {
    const ai = createFakeAi(streamOf([textChunk("Gastou "), textChunk("80,"), "data: [DONE]\n\n"]));
    const deltas: string[] = [];

    const output = await new WorkersAiProvider(ai, MODEL).generate(promptBody("Quanto gastei?"), {
      onDelta: (text) => deltas.push(text),
    });

    expect(deltas).toEqual(["Gastou ", "80,"]);
    expect(output).toEqual({ text: "Gastou 80," });
  });

  it("asks the binding for a stream with the same model and messages", async () => {
    const ai = createFakeAi(streamOf([textChunk("ok")]));

    await new WorkersAiProvider(ai, MODEL).generate(promptBody("oi"), { onDelta: () => undefined });

    expect(ai.calls[0]?.model).toBe(MODEL);
    expect(ai.calls[0]?.input).toMatchObject({ stream: true, messages: [{ role: "user", content: "oi" }] });
  });

  it("joins an event split across network chunks", async () => {
    const line = textChunk("Olá, mundo");
    const ai = createFakeAi(streamOf([line.slice(0, 12), line.slice(12)]));
    const deltas: string[] = [];

    const output = await new WorkersAiProvider(ai, MODEL).generate(promptBody("oi"), {
      onDelta: (text) => deltas.push(text),
    });

    expect(deltas).toEqual(["Olá, mundo"]);
    expect(output).toEqual({ text: "Olá, mundo" });
  });

  it("ignores empty and null deltas, and events without choices", async () => {
    const ai = createFakeAi(
      streamOf([
        sse({ choices: [{ delta: { role: "assistant", content: null } }] }),
        textChunk(""),
        sse({ usage: { total_tokens: 3 }, choices: [] }),
        textChunk("fim"),
      ]),
    );
    const deltas: string[] = [];

    const output = await new WorkersAiProvider(ai, MODEL).generate(promptBody("oi"), {
      onDelta: (text) => deltas.push(text),
    });

    expect(deltas).toEqual(["fim"]);
    expect(output).toEqual({ text: "fim" });
  });

  it("assembles a tool call streamed in fragments", async () => {
    const ai = createFakeAi(
      streamOf([
        sse({
          choices: [
            {
              delta: {
                tool_calls: [{ index: 0, id: "call_abc", function: { name: "read_month_summary", arguments: "" } }],
              },
            },
          ],
        }),
        sse({ choices: [{ delta: { tool_calls: [{ index: 0, function: { arguments: '{"month":' } }] } }] }),
        sse({ choices: [{ delta: { tool_calls: [{ index: 0, function: { arguments: '"2026-12"}' } }] } }] }),
        "data: [DONE]\n\n",
      ]),
    );
    const deltas: string[] = [];

    const output = await new WorkersAiProvider(ai, MODEL).generate(promptBody("resumo"), {
      onDelta: (text) => deltas.push(text),
    });

    expect(deltas).toEqual([]);
    expect(output).toEqual({
      toolCalls: [{ id: "call_abc", name: "read_month_summary", arguments: '{"month":"2026-12"}' }],
    });
  });

  it("rejects when the model stream breaks in the middle", async () => {
    const ai = createFakeAi(streamOf([textChunk("parcial")], "error"));
    const deltas: string[] = [];

    await expect(
      new WorkersAiProvider(ai, MODEL).generate(promptBody("oi"), { onDelta: (text) => deltas.push(text) }),
    ).rejects.toThrow("connection reset");
    expect(deltas).toEqual(["parcial"]);
  });

  it("cancels the model stream and rejects when the caller aborts", async () => {
    let cancelled = false;
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode(textChunk("começo")));
      },
      cancel() {
        cancelled = true;
      },
    });
    const controller = new AbortController();

    await expect(
      new WorkersAiProvider(createFakeAi(body), MODEL).generate(promptBody("oi"), {
        signal: controller.signal,
        onDelta: () => controller.abort(),
      }),
    ).rejects.toMatchObject({ name: "AbortError" });
    expect(cancelled).toBe(true);
  });

  it("cancels at once when the signal is already aborted", async () => {
    let cancelled = false;
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode(textChunk("x")));
      },
      cancel() {
        cancelled = true;
      },
    });
    const controller = new AbortController();
    controller.abort();

    await expect(
      new WorkersAiProvider(createFakeAi(body), MODEL).generate(promptBody("oi"), {
        signal: controller.signal,
        onDelta: () => undefined,
      }),
    ).rejects.toMatchObject({ name: "AbortError" });
    expect(cancelled).toBe(true);
  });

  it("reports an exhausted quota before any delta is sent", async () => {
    const deltas: string[] = [];

    await expect(
      new WorkersAiProvider(createQuotaExhaustedAi(), MODEL).generate(promptBody("oi"), {
        onDelta: (text) => deltas.push(text),
      }),
    ).rejects.toBeInstanceOf(QuotaExhaustedError);
    expect(deltas).toEqual([]);
  });

  it("writes deltas as NDJSON lines through the stream route", async () => {
    const ai = createFakeAi(streamOf([textChunk("Olá"), textChunk(", mundo"), "data: [DONE]\n\n"]));
    const request = new Request("https://worker.test/infer/stream", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(promptBody("oi")),
    });

    const lines = await readLines(await handleInferStream(request, new WorkersAiProvider(ai, MODEL)));

    expect(lines).toEqual([{ delta: "Olá" }, { delta: ", mundo" }, { output: { text: "Olá, mundo" } }]);
  });
});

describe("WorkersAiProvider without streaming", () => {
  it("keeps the single non-stream call when no onDelta is given", async () => {
    const ai = createFakeAi();

    const output = await new WorkersAiProvider(ai, MODEL).generate(promptBody("oi"));

    expect(ai.calls[0]?.input.stream).toBeUndefined();
    expect(output).toEqual({ text: "ok" });
  });
});
