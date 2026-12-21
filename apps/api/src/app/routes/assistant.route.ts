import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { streamSSE, type SSEStreamingApi } from "hono/streaming";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import {
  assistantConversationParamSchema,
  assistantImportParamSchema,
  assistantMessageFormSchema,
  type AssistantConversation,
  type AssistantError,
  type AssistantMessageForm,
  type AssistantStoredMessage,
} from "@/domains/ai";
import { idempotencyKeySchema } from "@/domains/finance";
import type { Container } from "@/app/container";
import { createRequireAuth, type AuthEnv } from "@/app/middleware/auth.middleware";
import { requireUserRateLimit } from "@/app/middleware/user-rate-limit.middleware";

export function createAssistantRoute(container: Container) {
  return new Hono<AuthEnv>()
    .use(createRequireAuth({ jwtKeys: container.jwtKeys, jwtIssuer: container.jwtIssuer, users: container.users }))
    .get("/conversations", async (c) => {
      const conversations = await container.assistant.listConversations(c.get("userId"));
      return c.json({ conversations: conversations.map(conversationBody) });
    })
    .get("/conversations/:id", zValidator("param", assistantConversationParamSchema), async (c) => {
      const conversation = await container.assistant.openConversation(c.get("userId"), c.req.valid("param").id);
      if (conversation === null) return c.json({ error: "conversation-not-found" }, 404);
      return c.json({ ...conversationBody(conversation), messages: conversation.messages.map(messageBody) });
    })
    .delete("/conversations/:id", zValidator("param", assistantConversationParamSchema), async (c) => {
      const removed = await container.assistant.removeConversation(c.get("userId"), c.req.valid("param").id);
      if (!removed) return c.json({ error: "conversation-not-found" }, 404);
      return c.json({ deleted: true });
    })
    .delete("/conversations", async (c) => {
      return c.json({ deleted: await container.assistant.removeAllConversations(c.get("userId")) });
    })
    .post(
      "/messages",
      requireUserRateLimit(container.assistantLimiter, "assistant"),
      zValidator("form", assistantMessageFormSchema),
      async (c) => {
        const form = c.req.valid("form");
        const statement = await toStatementUpload(form);
        const result = await container.perf.measure("chat", () =>
          container.assistant.ask(c.get("userId"), {
            message: form.message,
            statement,
            conversationId: form.conversation_id ?? null,
          }),
        );
        if (!result.ok) return c.json(errorBody(result.error), ERROR_STATUS[result.error.code]);
        return c.json({
          reply: result.value.reply,
          import_id: result.value.importId,
          conversation_id: result.value.conversationId,
        });
      },
    )
    .post(
      "/messages/stream",
      requireUserRateLimit(container.assistantLimiter, "assistant"),
      zValidator("form", assistantMessageFormSchema),
      (c) => {
        const userId = c.get("userId");
        const form = c.req.valid("form");
        return streamSSE(c, (stream) => streamAnswer(container, userId, form, stream, c.req.raw.signal));
      },
    )
    .post("/imports/:id/confirm", zValidator("param", assistantImportParamSchema), async (c) => {
      const key = c.req.header("Idempotency-Key") ?? null;
      if (key !== null && !idempotencyKeySchema.safeParse(key).success) {
        return c.json({ error: "invalid-idempotency-key" }, 400);
      }
      const result = await container.perf.measure("chat", () =>
        container.assistant.confirm(c.get("userId"), c.req.valid("param").id, key),
      );
      if (!result.ok) return c.json({ error: result.error }, result.error === "import-not-found" ? 404 : 409);
      return c.json({
        import_id: result.value.importId,
        line_count: result.value.lineCount,
        total: result.value.total,
      });
    })
    .post("/imports/:id/discard", zValidator("param", assistantImportParamSchema), async (c) => {
      const result = await container.perf.measure("chat", () =>
        container.assistant.discard(c.get("userId"), c.req.valid("param").id),
      );
      if (!result.ok) return c.json({ error: result.error }, result.error === "import-not-found" ? 404 : 409);
      return c.json({ discarded: true });
    });
}

async function streamAnswer(
  container: Container,
  userId: string,
  form: AssistantMessageForm,
  stream: SSEStreamingApi,
  signal: AbortSignal,
): Promise<void> {
  // Escritas em ordem; falha de escrita (cliente saiu) não derruba a geração.
  let queue: Promise<void> = Promise.resolve();
  const send = (event: { event: string; data: string }) => {
    queue = queue.then(() => stream.writeSSE(event)).catch(() => undefined);
    return queue;
  };
  try {
    await send(sseEvent("status", { stage: "thinking" }));
    const statement = await toStatementUpload(form);
    const result = await container.perf.measure("chat", () =>
      container.assistant.ask(userId, {
        message: form.message,
        statement,
        conversationId: form.conversation_id ?? null,
        onToolRun: () => send(sseEvent("status", { stage: "tool" })),
        onDelta: (text) => void send(sseEvent("delta", { text })),
        signal,
      }),
    );
    if (signal.aborted) return;
    if (!result.ok) {
      await send(sseEvent("error", { code: result.error.code, message: ERROR_MESSAGES[result.error.code] }));
      return;
    }
    await send(
      sseEvent("done", {
        conversation_id: result.value.conversationId,
        import_id: result.value.importId,
        reply: result.value.reply,
      }),
    );
  } catch {
    if (signal.aborted) return;
    await send(sseEvent("error", { code: "application-failure", message: ERROR_MESSAGES["application-failure"] }));
  } finally {
    await queue;
  }
}

function sseEvent(event: string, data: unknown) {
  return { event, data: JSON.stringify(data) };
}

function conversationBody(conversation: AssistantConversation) {
  return {
    id: conversation.id,
    title: conversation.title,
    created_at: conversation.createdAt.toISOString(),
    updated_at: conversation.updatedAt.toISOString(),
  };
}

function messageBody(message: AssistantStoredMessage) {
  return {
    id: message.id,
    role: message.role,
    content: message.content,
    created_at: message.createdAt.toISOString(),
  };
}

async function toStatementUpload(form: AssistantMessageForm) {
  if (form.file === undefined) return null;
  return {
    bytes: new Uint8Array(await form.file.arrayBuffer()),
    contentType: form.file.type,
    accountId: form.account_id ?? null,
    cardId: form.card_id ?? null,
    statementPeriod: form.statement_period ?? null,
  };
}

function errorBody(error: AssistantError) {
  const reason = error.code === "statement-rejected" ? error.reason : error.code;
  return { error: reason, message: ERROR_MESSAGES[error.code] };
}

const ERROR_STATUS: Record<AssistantError["code"], ContentfulStatusCode> = {
  "quota-exhausted": 429,
  "application-failure": 502,
  "account-not-found": 404,
  "conversation-not-found": 404,
  "statement-rejected": 422,
};

const ERROR_MESSAGES: Record<AssistantError["code"], string> = {
  "quota-exhausted": "Limite de uso da IA atingido. Tente mais tarde.",
  "application-failure": "Não consegui processar sua mensagem. Entre em contato com a administração.",
  "account-not-found": "Conta não encontrada.",
  "conversation-not-found": "Conversa não encontrada.",
  "statement-rejected":
    "Não consegui ler este extrato. Confira se é o PDF original do banco, sem senha, e envie de novo.",
};
