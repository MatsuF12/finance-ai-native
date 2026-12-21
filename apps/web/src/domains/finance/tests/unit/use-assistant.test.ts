import { afterEach, describe, expect, it, vi } from "vitest";
import { askAssistant, confirmAssistantImport } from "@/domains/finance/hooks/use-assistant";
import type { AssistantQuestion } from "@/domains/finance/types/assistant-thread.types";
import { createApiClient } from "@/infra/api-client";

const API_URL = "http://api.test";
const ACCOUNT_ID = "22222222-2222-4222-8222-222222222222";
const IMPORT_ID = "33333333-3333-4333-8333-333333333333";
const CARD_ID = "44444444-4444-4444-8444-444444444444";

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
      Response.json({ reply: "Li 2 lançamentos.", import_id: IMPORT_ID }),
    );
    vi.stubGlobal("fetch", fakeFetch);

    const outcome = await askAssistant(
      question({ message: "analise", file: pdf(), accountId: ACCOUNT_ID }),
      "session-token",
      createApiClient(API_URL),
    );

    expect(outcome).toEqual({ ok: true, value: { reply: "Li 2 lançamentos.", importId: IMPORT_ID } });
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
