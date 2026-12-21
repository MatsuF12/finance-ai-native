import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { askAssistantStream } from "@/domains/finance/hooks/use-assistant";
import { AssistantComposer } from "@/domains/finance/components/assistant-composer";
import { AssistantThread } from "@/domains/finance/components/assistant-thread";
import type { AssistantMessage, AssistantStreamEvent } from "@/domains/finance/types/assistant-thread.types";
import { createSseParser } from "@/domains/finance/utils/assistant-sse.util";
import { pendingMessageOf, stoppedMessageOf, streamedMessageOf } from "@/domains/finance/utils/assistant-thread.util";
import { createApiClient } from "@/infra/api-client";

const API_URL = "http://api.test";
const CONVERSATION_ID = "55555555-5555-4555-8555-555555555555";

afterEach(() => {
  vi.unstubAllGlobals();
});

function sseResponse(chunks: string[]): Response {
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  });
  return new Response(body, { status: 200, headers: { "Content-Type": "text/event-stream" } });
}

function question() {
  return { message: "Quanto gastei?", file: null, accountId: null, cardId: null, statementPeriod: null };
}

describe("createSseParser", () => {
  it("joins an event split across chunks and ignores incomplete tails", () => {
    const received: { event: string; data: string }[] = [];
    const push = createSseParser((message) => received.push(message));

    push("event: del");
    push('ta\ndata: {"text":"Ol');
    push('á"}\n\nevent: done\r\ndata: {"reply"');

    expect(received).toEqual([{ event: "delta", data: '{"text":"Olá"}' }]);

    push(':"ok"}\r\n\r\n');

    expect(received.at(-1)).toEqual({ event: "done", data: '{"reply":"ok"}' });
  });

  it("keeps the default event name when the block has no event line", () => {
    const received: { event: string; data: string }[] = [];
    createSseParser((message) => received.push(message))('data: {"a":1}\n\n');

    expect(received).toEqual([{ event: "message", data: '{"a":1}' }]);
  });
});

describe("askAssistantStream", () => {
  it("reports status and deltas as they arrive and returns the final message", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>(async () =>
        sseResponse([
          'event: status\ndata: {"stage":"thinking"}\n\n',
          'event: delta\ndata: {"text":"Gastou "}\n\nevent: de',
          'lta\ndata: {"text":"80,00."}\n\n',
          'event: done\ndata: {"conversation_id":"' +
            CONVERSATION_ID +
            '","import_id":null,"reply":"Gastou 80,00."}\n\n',
        ]),
      ),
    );
    const events: AssistantStreamEvent[] = [];

    const outcome = await askAssistantStream(
      question(),
      "session-token",
      (event) => events.push(event),
      createApiClient(API_URL),
    );

    expect(events).toEqual([
      { kind: "status", stage: "thinking" },
      { kind: "delta", text: "Gastou " },
      { kind: "delta", text: "80,00." },
    ]);
    expect(outcome).toEqual({
      ok: true,
      value: { reply: "Gastou 80,00.", importId: null, conversationId: CONVERSATION_ID },
    });
  });

  it("returns the pt-BR message of an error event without a reply", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>(async () =>
        sseResponse([
          'event: status\ndata: {"stage":"thinking"}\n\n',
          'event: error\ndata: {"code":"quota-exhausted","message":"Limite de uso da IA atingido. Tente mais tarde."}\n\n',
        ]),
      ),
    );

    const outcome = await askAssistantStream(question(), "session-token", () => undefined, createApiClient(API_URL));

    expect(outcome).toEqual({
      ok: false,
      kind: "quota",
      message: "Limite de uso da IA atingido. Tente mais tarde.",
    });
  });

  it("reports a network failure when the stream ends without done or error", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>(async () => sseResponse(['event: delta\ndata: {"text":"Oi"}\n\n'])),
    );

    const outcome = await askAssistantStream(question(), "session-token", () => undefined, createApiClient(API_URL));

    expect(outcome).toEqual({ ok: false, kind: "transient", message: "A IA não respondeu. Tente novamente." });
  });

  it("answers 429 from the rate limit without reading a stream", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>(async () => Response.json({ error: "rate-limited" }, { status: 429 })),
    );

    const outcome = await askAssistantStream(question(), "session-token", () => undefined, createApiClient(API_URL));

    expect(outcome).toEqual({
      ok: false,
      kind: "quota",
      message: "Seu limite de uso da IA foi atingido. Tente mais tarde.",
    });
  });
});

describe("assistant stream cancellation", () => {
  it("aborts the request and reports cancelled when the signal fires mid-stream", async () => {
    const encoder = new TextEncoder();
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>(async (input, init) => {
        const signal = input instanceof Request ? input.signal : init?.signal;
        const body = new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(encoder.encode('event: delta\ndata: {"text":"Gastou "}\n\n'));
            signal?.addEventListener("abort", () => controller.error(new DOMException("aborted", "AbortError")));
          },
        });
        return new Response(body, { status: 200, headers: { "Content-Type": "text/event-stream" } });
      }),
    );
    const controller = new AbortController();
    const events: AssistantStreamEvent[] = [];

    const outcome = await askAssistantStream(
      question(),
      "session-token",
      (event) => {
        events.push(event);
        if (event.kind === "delta") controller.abort();
      },
      createApiClient(API_URL),
      controller.signal,
    );

    expect(outcome).toEqual({ ok: false, kind: "cancelled", message: "Resposta cancelada." });
    expect(events).toEqual([{ kind: "delta", text: "Gastou " }]);
  });

  it("keeps the partial text and marks it as interrupted when stopped", () => {
    const partial = streamedMessageOf(pendingMessageOf(), { kind: "delta", text: "Gastou " });

    const stopped = stoppedMessageOf(partial);

    expect(stopped.text).toBe("Gastou ");
    expect(stopped.state).toBe("reply");
    expect(stopped.notice).toBe("Resposta interrompida.");
  });

  it("clears the text when a tool status arrives after a preamble", () => {
    const preamble = streamedMessageOf(pendingMessageOf(), { kind: "delta", text: "Vou consultar." });

    const consulting = streamedMessageOf(preamble, { kind: "status", stage: "tool" });

    expect(consulting.text).toBe("");
    expect(consulting.state).toBe("tool");
  });

  it("shows the stop button instead of send while a reply streams", () => {
    const composer = (pending: boolean) =>
      renderToStaticMarkup(
        <AssistantComposer
          draft=""
          onDraftChange={() => undefined}
          file={null}
          onAttach={() => undefined}
          accounts={{ status: "loading" }}
          accountId=""
          onAccountChange={() => undefined}
          cards={{ status: "loading" }}
          invoice={{
            cardId: "",
            cycle: "",
            message: null,
            onCardChange: () => undefined,
            onCycleChange: () => undefined,
          }}
          canSend={!pending}
          pending={pending}
          onSend={() => undefined}
          onCancel={() => undefined}
        />,
      );

    expect(composer(true)).toContain('aria-label="Parar resposta"');
    expect(composer(true)).not.toContain('aria-label="Enviar"');
    expect(composer(false)).toContain('aria-label="Enviar"');
  });
});

describe("streamed assistant bubble", () => {
  function threadWith(message: AssistantMessage): string {
    return renderToStaticMarkup(
      <AssistantThread
        messages={[message]}
        pending
        onPick={() => undefined}
        onConfirm={() => undefined}
        onDismiss={() => undefined}
        onRetry={() => undefined}
      />,
    );
  }

  it("shows Pensando… before the first delta and switches to the tool label", () => {
    const pending = pendingMessageOf();

    expect(threadWith(pending)).toContain("Pensando…");

    const consulting = streamedMessageOf(pending, { kind: "status", stage: "tool" });

    expect(threadWith(consulting)).toContain("Consultando seus dados…");
    expect(threadWith(consulting)).not.toContain("Pensando…");
  });

  it("accumulates deltas into the bubble and drops the indicator", () => {
    const first = streamedMessageOf(pendingMessageOf(), { kind: "delta", text: "Gastou " });
    const second = streamedMessageOf(first, { kind: "delta", text: "80,00." });
    const markup = threadWith(second);

    expect(second.text).toBe("Gastou 80,00.");
    expect(markup).toContain("Gastou 80,00.");
    expect(markup).not.toContain("Pensando…");
  });

  it("keeps the markdown renderer on streamed text", () => {
    const message = streamedMessageOf(pendingMessageOf(), { kind: "delta", text: "**Total**: <b>x</b>" });
    const markup = threadWith(message);

    expect(markup).toContain("<strong>Total</strong>");
    expect(markup).not.toContain("<b>x</b>");
  });
});
