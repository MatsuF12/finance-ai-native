import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import {
  assistantImportParamSchema,
  assistantMessageFormSchema,
  type AssistantError,
  type AssistantMessageForm,
} from "@/domains/ai";
import { idempotencyKeySchema } from "@/domains/finance";
import type { Container } from "@/app/container";
import { createRequireAuth, type AuthEnv } from "@/app/middleware/auth.middleware";
import { requireUserRateLimit } from "@/app/middleware/user-rate-limit.middleware";

export function createAssistantRoute(container: Container) {
  return new Hono<AuthEnv>()
    .use(createRequireAuth({ jwtKeys: container.jwtKeys, jwtIssuer: container.jwtIssuer, users: container.users }))
    .post(
      "/messages",
      requireUserRateLimit(container.assistantLimiter, "assistant"),
      zValidator("form", assistantMessageFormSchema),
      async (c) => {
        const form = c.req.valid("form");
        const statement = await toStatementUpload(form);
        const result = await container.perf.measure("chat", () =>
          container.assistant.ask(c.get("userId"), { message: form.message, statement }),
        );
        if (!result.ok) return c.json(errorBody(result.error), ERROR_STATUS[result.error.code]);
        return c.json({ reply: result.value.reply, import_id: result.value.importId });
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
  "statement-rejected": 422,
};

const ERROR_MESSAGES: Record<AssistantError["code"], string> = {
  "quota-exhausted": "Limite de uso da IA atingido. Tente mais tarde.",
  "application-failure": "Não consegui processar sua mensagem. Entre em contato com a administração.",
  "account-not-found": "Conta não encontrada.",
  "statement-rejected": "Não consegui ler o extrato.",
};
