import { afterEach, describe, expect, it, vi } from "vitest";
import type { InferenceProvider } from "@/domains/ai";
import { OllamaProvider } from "@/infra";
import { handleInferStream } from "@/app/routes/infer.route";
import { promptBody } from "@/app/tests/support/fakes.support";

function ndjson(lines: unknown[]): Response {
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const line of lines) controller.enqueue(encoder.encode(`${JSON.stringify(line)}\n`));
      controller.close();
    },
  });
  return new Response(body, { status: 200 });
}

function streamRequest(body: unknown): Request {
  return new Request("https://worker.test/infer/stream", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

async function readLines(response: Response): Promise<unknown[]> {
  const text = await response.text();
  return text
    .split("\n")
    .filter((line) => line !== "")
    .map((line) => JSON.parse(line) as unknown);
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("OllamaProvider streaming", () => {
  it("asks Ollama for a stream and reports each content piece as it arrives", async () => {
    const fetchSpy = vi.fn<typeof fetch>(async () =>
      ndjson([
        { message: { role: "assistant", content: "Gastou " }, done: false },
        { message: { role: "assistant", content: "80," }, done: false },
        { message: { role: "assistant", content: "" }, done: true, total_duration: 2_000_000 },
      ]),
    );
    vi.stubGlobal("fetch", fetchSpy);
    const deltas: string[] = [];
    const provider = new OllamaProvider("http://ollama.test", "qwen2.5:14b");

    const output = await provider.generate(promptBody("Quanto gastei?"), { onDelta: (text) => deltas.push(text) });

    expect(JSON.parse(String(fetchSpy.mock.calls[0]?.[1]?.body))).toMatchObject({ stream: true });
    expect(deltas).toEqual(["Gastou ", "80,"]);
    expect(output).toEqual({ text: "Gastou 80," });
  });

  it("joins a stream split across network chunks and keeps tool calls", async () => {
    const encoder = new TextEncoder();
    const line = JSON.stringify({
      message: {
        role: "assistant",
        content: "",
        tool_calls: [{ function: { name: "read_month_summary", arguments: {} } }],
      },
      done: false,
    });
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode(line.slice(0, 20)));
        controller.enqueue(encoder.encode(`${line.slice(20)}\n{"done":true}\n`));
        controller.close();
      },
    });
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>(async () => new Response(body, { status: 200 })),
    );
    const provider = new OllamaProvider("http://ollama.test", "qwen2.5:14b");

    const output = await provider.generate(promptBody("Quanto gastei?"), { onDelta: () => undefined });

    expect(output).toEqual({ toolCalls: [{ id: "call_0", name: "read_month_summary", arguments: "{}" }] });
  });

  it("keeps the non-streaming request when no onDelta is given", async () => {
    const fetchSpy = vi.fn<typeof fetch>(async () => Response.json({ message: { content: "ok" } }));
    vi.stubGlobal("fetch", fetchSpy);
    const provider = new OllamaProvider("http://ollama.test", "qwen2.5:14b");

    const output = await provider.generate(promptBody("oi"));

    expect(JSON.parse(String(fetchSpy.mock.calls[0]?.[1]?.body))).toMatchObject({ stream: false });
    expect(output).toEqual({ text: "ok" });
  });
});

describe("handleInferStream", () => {
  it("writes each delta before the final output line", async () => {
    const provider: InferenceProvider = {
      generate: async (_request, options) => {
        options?.onDelta?.("Olá");
        options?.onDelta?.(", mundo");
        return { text: "Olá, mundo" };
      },
    };

    const lines = await readLines(await handleInferStream(streamRequest(promptBody("oi")), provider));

    expect(lines).toEqual([{ delta: "Olá" }, { delta: ", mundo" }, { output: { text: "Olá, mundo" } }]);
  });

  it("sends a non-streaming provider's text as one delta before the output", async () => {
    const provider: InferenceProvider = { generate: async () => ({ text: "tudo de uma vez" }) };

    const lines = await readLines(await handleInferStream(streamRequest(promptBody("oi")), provider));

    expect(lines).toEqual([{ delta: "tudo de uma vez" }, { output: { text: "tudo de uma vez" } }]);
  });

  it("reports a provider failure as an error line", async () => {
    const provider: InferenceProvider = {
      generate: async () => {
        throw Object.assign(new Error("down"), { name: "TimeoutError" });
      },
    };

    const lines = await readLines(await handleInferStream(streamRequest(promptBody("oi")), provider));

    expect(lines).toEqual([{ error: "unavailable" }]);
  });

  it("rejects an invalid body before the stream starts", async () => {
    const provider: InferenceProvider = { generate: async () => ({ text: "x" }) };

    const response = await handleInferStream(streamRequest({ messages: [] }), provider);

    expect(response.status).toBe(400);
  });
});
