import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  AssistantConversations,
  conversationDateLabel,
  DeleteConfirm,
} from "@/domains/finance/components/assistant-conversations";
import type { ConversationsState } from "@/domains/finance/hooks/use-assistant-conversations";
import { storedMessageOf } from "@/domains/finance/utils/assistant-thread.util";

const noop = () => {};

const READY: ConversationsState = {
  status: "ready",
  items: [{ id: "c1", title: "Gastos de dezembro", updatedAt: "2026-12-02T10:00:00.000Z" }],
};

function listOf(state: ConversationsState, activeId: string | null = null) {
  return renderToStaticMarkup(
    <AssistantConversations
      variant="page"
      state={state}
      activeId={activeId}
      disabled={false}
      onNew={noop}
      onOpen={noop}
      onRemove={noop}
      onRemoveAll={noop}
      onRetry={noop}
    />,
  );
}

describe("AssistantConversations", () => {
  it("shows the empty state and no bulk delete when there are no conversations", () => {
    const markup = listOf({ status: "ready", items: [] });

    expect(markup).toContain("Nenhuma conversa ainda. Faça sua primeira pergunta.");
    expect(markup).toContain("Nova conversa");
    expect(markup).not.toContain("Apagar todas");
  });

  it("lists each conversation with a full-title tooltip, a relative date and icon delete", () => {
    const markup = listOf(READY);

    expect(markup).toContain('title="Gastos de dezembro"');
    expect(markup).toContain("truncate");
    expect(markup).toContain('aria-label="Apagar conversa Gastos de dezembro"');
    expect(markup).toContain("opacity-0");
    expect(markup).toContain("Apagar todas");
  });

  it("marks the open conversation", () => {
    expect(listOf(READY, "c1")).toContain('aria-current="true"');
    expect(listOf(READY, null)).not.toContain("aria-current");
  });

  it("shows a skeleton while loading, without the empty message", () => {
    const markup = listOf({ status: "loading" });

    expect(markup).toContain("Carregando conversas");
    expect(markup).toContain('role="status"');
    expect(markup).not.toContain("Nenhuma conversa ainda.");
  });

  it("shows the error with a retry action", () => {
    const markup = listOf({ status: "error", message: "Não foi possível carregar as conversas." });

    expect(markup).toContain('role="alert"');
    expect(markup).toContain("Não foi possível carregar as conversas.");
    expect(markup).toContain("Tentar de novo");
  });
});

describe("conversationDateLabel", () => {
  const now = new Date(2026, 11, 21, 15, 0);

  it("labels today and yesterday, and dates older than that as day and short month", () => {
    expect(conversationDateLabel(new Date(2026, 11, 21, 8, 30).toISOString(), now)).toBe("hoje");
    expect(conversationDateLabel(new Date(2026, 11, 20, 23, 59).toISOString(), now)).toBe("ontem");
    expect(conversationDateLabel(new Date(2026, 11, 12, 10, 0).toISOString(), now)).toBe("12 dez");
  });

  it("returns an empty label for an invalid date", () => {
    expect(conversationDateLabel("não é data", now)).toBe("");
  });
});

describe("DeleteConfirm", () => {
  it("asks before deleting, with a cancel option", () => {
    const markup = renderToStaticMarkup(
      <DeleteConfirm question="Apagar esta conversa?" onConfirm={noop} onCancel={noop} />,
    );

    expect(markup).toContain("Apagar esta conversa?");
    expect(markup).toContain(">Apagar<");
    expect(markup).toContain(">Cancelar<");
  });
});

describe("storedMessageOf", () => {
  it("maps a stored user message to a sent bubble and an assistant message to a reply", () => {
    const user = storedMessageOf({
      id: "m1",
      role: "user",
      content: "Quanto gastei?",
      createdAt: "2026-12-01T10:00:00.000Z",
    });
    const assistant = storedMessageOf({
      id: "m2",
      role: "assistant",
      content: "80,00.",
      createdAt: "2026-12-01T10:00:01.000Z",
    });

    expect(user).toMatchObject({ id: "m1", role: "user", text: "Quanto gastei?", state: "sent", importId: null });
    expect(assistant).toMatchObject({ id: "m2", role: "assistant", text: "80,00.", state: "reply", importId: null });
  });
});
