import { afterEach, describe, expect, it, vi } from "vitest";
import {
  askAssistant,
  confirmAssistantImport,
  listAssistantConversations,
  openAssistantConversation,
  removeAllAssistantConversations,
  removeAssistantConversation,
} from "@/domains/finance/hooks/use-assistant";
import type { AssistantQuestion } from "@/domains/finance/types/assistant-thread.types";
import { createApiClient } from "@/infra/api-client";

const API_URL = "http://api.test";
const ACCOUNT_ID = "22222222-2222-4222-8222-222222222222";
const IMPORT_ID = "33333333-3333-4333-8333-333333333333";
const CARD_ID = "44444444-4444-4444-8444-444444444444";
const CONVERSATION_ID = "55555555-5555-4555-8555-555555555555";

afterEach(() => {
  vi.unstubAllGlobals();
});

function pdf(): File {
  return new File(["%PDF-1.4"], "fatura.pdf", { type: "application/pdf" });
}

function question(overrides: Partial<AssistantQuestion> = {}): AssistantQuestion {
  return { message: "", file: null, accountId: null, cardId: null, statementPeriod: null, ...overrides };
}

describe("useAssistant", () => {
  it("returns unauthenticated without a session and does not call the API", async () => {
    const fakeFetch = vi.fn();
    vi.stubGlobal("fetch", fakeFetch);

    const outcome = await askAssistant(question({ message: "oi" }), null, createApiClient(API_URL));

    expect(outcome.ok).toBe(false);
    expect(fakeFetch).not.toHaveBeenCalled();
  });

  it("FS-48: a PDF is refused without its account and the API is not called", async () => {
    const fakeFetch = vi.fn();
    vi.stubGlobal("fetch", fakeFetch);

    const outcome = await askAssistant(question({ file: pdf() }), "session-token", createApiClient(API_URL));

    expect(outcome).toEqual({ ok: false, message: "Escolha a conta do extrato." });
    expect(fakeFetch).not.toHaveBeenCalled();
  });

  it("sends the message with the PDF and its account, and returns the reply", async () => {
    const fakeFetch = vi.fn<typeof fetch>(async () =>
      Response.json({ reply: "Li 2 lançamentos.", import_id: IMPORT_ID, conversation_id: CONVERSATION_ID }),
    );
    vi.stubGlobal("fetch", fakeFetch);

    const outcome = await askAssistant(
      question({ message: "analise", file: pdf(), accountId: ACCOUNT_ID }),
      "session-token",
      createApiClient(API_URL),
    );

    expect(outcome).toEqual({
      ok: true,
      value: { reply: "Li 2 lançamentos.", importId: IMPORT_ID, conversationId: CONVERSATION_ID },
    });
    const [url, init] = fakeFetch.mock.calls[0] ?? [];
    expect(String(url)).toBe(`${API_URL}/assistant/messages`);
    const form = init?.body as FormData;
    expect(form.get("message")).toBe("analise");
    expect(form.get("account_id")).toBe(ACCOUNT_ID);
    expect(form.get("card_id")).toBeNull();
    expect(form.get("statement_period")).toBeNull();
  });

  it("sends the card and the cycle start of an invoice, as the endpoint names them", async () => {
    const fakeFetch = vi.fn<typeof fetch>(async () => Response.json({ reply: "ok", import_id: IMPORT_ID }));
    vi.stubGlobal("fetch", fakeFetch);

    await askAssistant(
      question({ file: pdf(), accountId: ACCOUNT_ID, cardId: CARD_ID, statementPeriod: "2026-12-05" }),
      "session-token",
      createApiClient(API_URL),
    );

    const form = fakeFetch.mock.calls[0]?.[1]?.body as FormData;
    expect(form.get("card_id")).toBe(CARD_ID);
    expect(form.get("statement_period")).toBe("2026-12-05");
  });

  it("confirms an assistant import through its confirm route", async () => {
    const fakeFetch = vi.fn<typeof fetch>(async () =>
      Response.json({ import_id: IMPORT_ID, line_count: 2, total: "-90.00" }),
    );
    vi.stubGlobal("fetch", fakeFetch);

    const outcome = await confirmAssistantImport(IMPORT_ID, "session-token", createApiClient(API_URL));

    expect(outcome).toEqual({ ok: true, message: "2 lançamento(s) confirmado(s)." });
    expect(String(fakeFetch.mock.calls[0]?.[0])).toBe(`${API_URL}/assistant/imports/${IMPORT_ID}/confirm`);
  });
});

describe("assistant conversations", () => {
  it("sends the conversation id so the API continues that conversation", async () => {
    const fakeFetch = vi.fn<typeof fetch>(async () =>
      Response.json({ reply: "ok", import_id: null, conversation_id: CONVERSATION_ID }),
    );
    vi.stubGlobal("fetch", fakeFetch);

    await askAssistant(question({ message: "e em janeiro?", conversationId: CONVERSATION_ID }), "session-token", createApiClient(API_URL));

    const form = fakeFetch.mock.calls[0]?.[1]?.body as FormData;
    expect(form.get("conversation_id")).toBe(CONVERSATION_ID);
  });

  it("lists the conversations returned by the API", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>(async () =>
        Response.json({
          conversations: [{ id: CONVERSATION_ID, title: "Gastos de dezembro", created_at: "2026-12-01T10:00:00.000Z", updated_at: "2026-12-02T10:00:00.000Z" }],
        }),
      ),
    );

    const outcome = await listAssistantConversations("session-token", createApiClient(API_URL));

    expect(outcome).toEqual({
      ok: true,
      items: [{ id: CONVERSATION_ID, title: "Gastos de dezembro", updatedAt: "2026-12-02T10:00:00.000Z" }],
    });
  });

  it("opens a conversation with its stored messages", async () => {
    const fakeFetch = vi.fn<typeof fetch>(async () =>
      Response.json({
        id: CONVERSATION_ID,
        title: "Gastos de dezembro",
        messages: [
          { id: "m1", role: "user", content: "Quanto gastei?", created_at: "2026-12-01T10:00:00.000Z" },
          { id: "m2", role: "assistant", content: "Gastou 80,00.", created_at: "2026-12-01T10:00:01.000Z" },
        ],
      }),
    );
    vi.stubGlobal("fetch", fakeFetch);

    const outcome = await openAssistantConversation(CONVERSATION_ID, "session-token", createApiClient(API_URL));

    expect(String(fakeFetch.mock.calls[0]?.[0])).toBe(`${API_URL}/assistant/conversations/${CONVERSATION_ID}`);
    expect(outcome.ok && outcome.value.messages.map((item) => item.role)).toEqual(["user", "assistant"]);
  });

  it("reports a conversation that no longer exists instead of opening it", async () => {
    vi.stubGlobal("fetch", vi.fn<typeof fetch>(async () => Response.json({ error: "conversation-not-found" }, { status: 404 })));

    const outcome = await openAssistantConversation(CONVERSATION_ID, "session-token", createApiClient(API_URL));

    expect(outcome).toEqual({ ok: false, message: "Esta conversa não existe mais. Inicie uma nova conversa." });
  });

  it("deletes one conversation with a DELETE on its path", async () => {
    const fakeFetch = vi.fn<typeof fetch>(async () => Response.json({ deleted: true }));
    vi.stubGlobal("fetch", fakeFetch);

    const removed = await removeAssistantConversation(CONVERSATION_ID, "session-token", createApiClient(API_URL));

    expect(removed).toBe(true);
    expect(fakeFetch.mock.calls[0]?.[1]?.method).toBe("DELETE");
    expect(String(fakeFetch.mock.calls[0]?.[0])).toBe(`${API_URL}/assistant/conversations/${CONVERSATION_ID}`);
  });

  it("deletes every conversation of the user", async () => {
    const fakeFetch = vi.fn<typeof fetch>(async () => Response.json({ deleted: 3 }));
    vi.stubGlobal("fetch", fakeFetch);

    const removed = await removeAllAssistantConversations("session-token", createApiClient(API_URL));

    expect(removed).toBe(true);
    expect(String(fakeFetch.mock.calls[0]?.[0])).toBe(`${API_URL}/assistant/conversations`);
  });

  it("does not call the API to delete without a session", async () => {
    const fakeFetch = vi.fn();
    vi.stubGlobal("fetch", fakeFetch);

    const removed = await removeAllAssistantConversations(null, createApiClient(API_URL));

    expect(removed).toBe(false);
    expect(fakeFetch).not.toHaveBeenCalled();
  });
});

