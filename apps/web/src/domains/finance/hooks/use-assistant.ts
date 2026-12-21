import type { InferRequestType } from "hono/client";
import { createApiClient } from "@/infra/api-client";
import { API_URL } from "@/shared/config/app.config";
import type {
  AssistantAnswer,
  AssistantConversationDetail,
  AssistantConversationItem,
  AssistantFailure,
  AssistantFailureKind,
  AssistantOutcome,
  AssistantQuestion,
  AssistantStoredMessage,
  AssistantStreamEvent,
} from "@/domains/finance/types/assistant-thread.types";
import { createSseParser } from "@/domains/finance/utils/assistant-sse.util";

type AssistantFile = InferRequestType<
  ReturnType<typeof createApiClient>["assistant"]["messages"]["$post"]
>["form"]["file"];

export type ConfirmOutcome = { ok: true; message: string } | { ok: false; message: string };

export type ConversationsOutcome = { ok: true; items: AssistantConversationItem[] } | { ok: false; message: string };

export type ConversationOpenOutcome = { ok: true; value: AssistantConversationDetail } | { ok: false; message: string };

interface ConversationRow {
  id: string;
  title: string;
  updated_at: string;
}

interface StoredRow {
  id: string;
  role: "user" | "assistant";
  content: string;
  created_at: string;
}

export async function askAssistant(
  question: AssistantQuestion,
  token: string | null,
  client = createApiClient(API_URL),
): Promise<AssistantOutcome> {
  const invalid = invalidQuestionOf(question, token);
  if (invalid !== null) return invalid;
  try {
    const response = await client.assistant.messages.$post(
      { form: formOf(question) },
      { headers: { Authorization: `Bearer ${token}` } },
    );
    if (response.status === 404 && question.conversationId) return { ok: false, message: CONVERSATION_GONE_MESSAGE };
    if (!response.ok) return failureOf(response.status);
    const body = (await response.json()) as { reply: string; import_id: string | null; conversation_id: string };
    return {
      ok: true,
      value: {
        reply: body.reply,
        importId: body.import_id,
        conversationId: body.conversation_id,
      } satisfies AssistantAnswer,
    };
  } catch {
    return failureOf(NETWORK_FAILURE);
  }
}

export async function askAssistantStream(
  question: AssistantQuestion,
  token: string | null,
  onEvent: (event: AssistantStreamEvent) => void,
  client = createApiClient(API_URL),
  signal?: AbortSignal,
): Promise<AssistantOutcome> {
  const invalid = invalidQuestionOf(question, token);
  if (invalid !== null) return invalid;
  const finished: { outcome: AssistantOutcome | null } = { outcome: null };
  const parse = createSseParser((message) => {
    const data = parseEventData(message.data);
    if (data === null) return;
    if (message.event === "status") onEvent({ kind: "status", stage: data.stage as "thinking" | "tool" });
    else if (message.event === "delta") onEvent({ kind: "delta", text: String(data.text) });
    else if (message.event === "done") finished.outcome = doneOutcomeOf(data);
    else if (message.event === "error") finished.outcome = errorOutcomeOf(data);
  });
  try {
    const response = await client.assistant.messages.stream.$post(
      { form: formOf(question) },
      { headers: { Authorization: `Bearer ${token}` }, init: { signal } },
    );
    if (response.status === 404 && question.conversationId) return { ok: false, message: CONVERSATION_GONE_MESSAGE };
    if (!response.ok) return failureOf(response.status);
    if (response.body === null) return failureOf(NETWORK_FAILURE);
    const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
    for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) parse(chunk.value);
    if (signal?.aborted) return CANCELLED_OUTCOME;
    return finished.outcome ?? failureOf(NETWORK_FAILURE);
  } catch {
    if (signal?.aborted) return CANCELLED_OUTCOME;
    return failureOf(NETWORK_FAILURE);
  }
}

const CANCELLED_OUTCOME: AssistantFailure = { ok: false, kind: "cancelled", message: "Resposta cancelada." };

function invalidQuestionOf(question: AssistantQuestion, token: string | null): AssistantFailure | null {
  if (token === null) return { ok: false, message: "Entre para usar o assistente." };
  if (question.message.trim() === "" && question.file === null) {
    return { ok: false, message: "Escreva uma mensagem ou anexe um PDF." };
  }
  if (question.file !== null && question.accountId === null) {
    return { ok: false, message: "Escolha a conta do extrato." };
  }
  return null;
}

function formOf(question: AssistantQuestion) {
  return {
    message: question.message,
    file: question.file === null ? undefined : (question.file as unknown as AssistantFile),
    account_id: question.accountId ?? undefined,
    card_id: question.cardId ?? undefined,
    statement_period: question.statementPeriod ?? undefined,
    conversation_id: question.conversationId ?? undefined,
  };
}

function parseEventData(raw: string): Record<string, unknown> | null {
  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function doneOutcomeOf(data: Record<string, unknown>): AssistantOutcome {
  return {
    ok: true,
    value: {
      reply: String(data.reply),
      importId: typeof data.import_id === "string" ? data.import_id : null,
      conversationId: String(data.conversation_id),
    },
  };
}

function errorOutcomeOf(data: Record<string, unknown>): AssistantOutcome {
  return { ok: false, kind: kindOfCode(String(data.code)), message: String(data.message) };
}

function kindOfCode(code: string): AssistantFailureKind {
  if (code === "quota-exhausted") return "quota";
  if (code === "account-not-found") return "account";
  if (code === "statement-rejected") return "rejected";
  return "application";
}

export async function listAssistantConversations(
  token: string | null,
  client = createApiClient(API_URL),
): Promise<ConversationsOutcome> {
  if (token === null) return { ok: false, message: "Entre para usar o assistente." };
  try {
    const response = await client.assistant.conversations.$get({}, { headers: { Authorization: `Bearer ${token}` } });
    if (!response.ok) return { ok: false, message: LIST_FAILED_MESSAGE };
    const body = (await response.json()) as { conversations: ConversationRow[] };
    return {
      ok: true,
      items: body.conversations.map((row) => ({ id: row.id, title: row.title, updatedAt: row.updated_at })),
    };
  } catch {
    return { ok: false, message: LIST_FAILED_MESSAGE };
  }
}

export async function openAssistantConversation(
  id: string,
  token: string | null,
  client = createApiClient(API_URL),
): Promise<ConversationOpenOutcome> {
  if (token === null) return { ok: false, message: "Entre para usar o assistente." };
  try {
    const response = await client.assistant.conversations[":id"].$get(
      { param: { id } },
      { headers: { Authorization: `Bearer ${token}` } },
    );
    if (response.status === 404) return { ok: false, message: CONVERSATION_GONE_MESSAGE };
    if (!response.ok) return { ok: false, message: OPEN_FAILED_MESSAGE };
    const body = (await response.json()) as { id: string; title: string; messages: StoredRow[] };
    return {
      ok: true,
      value: {
        id: body.id,
        title: body.title,
        messages: body.messages.map((row): AssistantStoredMessage => ({
          id: row.id,
          role: row.role,
          content: row.content,
          createdAt: row.created_at,
        })),
      },
    };
  } catch {
    return { ok: false, message: OPEN_FAILED_MESSAGE };
  }
}

export async function removeAssistantConversation(
  id: string,
  token: string | null,
  client = createApiClient(API_URL),
): Promise<boolean> {
  if (token === null) return false;
  try {
    const response = await client.assistant.conversations[":id"].$delete(
      { param: { id } },
      { headers: { Authorization: `Bearer ${token}` } },
    );
    return response.ok;
  } catch {
    return false;
  }
}

export async function removeAllAssistantConversations(
  token: string | null,
  client = createApiClient(API_URL),
): Promise<boolean> {
  if (token === null) return false;
  try {
    const response = await client.assistant.conversations.$delete(
      {},
      { headers: { Authorization: `Bearer ${token}` } },
    );
    return response.ok;
  } catch {
    return false;
  }
}

export async function confirmAssistantImport(
  importId: string,
  token: string | null,
  client = createApiClient(API_URL),
): Promise<ConfirmOutcome> {
  if (token === null) return { ok: false, message: "Entre para confirmar a importação." };
  try {
    const response = await client.assistant.imports[":id"].confirm.$post(
      { param: { id: importId } },
      { headers: { Authorization: `Bearer ${token}`, "Idempotency-Key": crypto.randomUUID() } },
    );
    if (response.status === 409) return { ok: false, message: REVIEW_FIRST_MESSAGE };
    if (!response.ok) return { ok: false, message: "Não foi possível confirmar a importação." };
    const body = (await response.json()) as { line_count: number };
    return { ok: true, message: `${body.line_count} lançamento(s) confirmado(s).` };
  } catch {
    return { ok: false, message: "Não foi possível confirmar a importação." };
  }
}

export async function discardAssistantImport(
  importId: string,
  token: string | null,
  client = createApiClient(API_URL),
): Promise<ConfirmOutcome> {
  if (token === null) return { ok: false, message: "Entre para descartar a importação." };
  try {
    const response = await client.assistant.imports[":id"].discard.$post(
      { param: { id: importId } },
      { headers: { Authorization: `Bearer ${token}` } },
    );
    if (!response.ok) return { ok: false, message: "Não foi possível descartar a importação." };
    return { ok: true, message: "Importação descartada." };
  } catch {
    return { ok: false, message: "Não foi possível descartar a importação." };
  }
}

const REVIEW_FIRST_MESSAGE = "Esta importação precisa ser resolvida na revisão antes de salvar.";
const CONVERSATION_GONE_MESSAGE = "Esta conversa não existe mais. Inicie uma nova conversa.";
const LIST_FAILED_MESSAGE = "Não foi possível carregar as conversas.";
const OPEN_FAILED_MESSAGE = "Não foi possível abrir a conversa.";

const NETWORK_FAILURE = 0;

function failureOf(status: number): AssistantFailure {
  const kind = kindOf(status);
  return { ok: false, kind, message: FAILURE_MESSAGES[kind] };
}

function kindOf(status: number): AssistantFailureKind {
  if (status === NETWORK_FAILURE || status === 408 || status === 503 || status === 504) return "transient";
  if (status === 429) return "quota";
  if (status === 404) return "account";
  if (status === 422) return "rejected";
  return "application";
}

const FAILURE_MESSAGES: Record<AssistantFailureKind, string> = {
  cancelled: "Resposta cancelada.",
  transient: "A IA não respondeu. Tente novamente.",
  quota: "Seu limite de uso da IA foi atingido. Tente mais tarde.",
  application: "Algo deu errado. Entre em contato com a administração.",
  account: "Conta não encontrada. Escolha outra conta.",
  rejected: "Não consegui ler o extrato.",
};
