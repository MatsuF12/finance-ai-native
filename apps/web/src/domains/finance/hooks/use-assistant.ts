import type { InferRequestType } from "hono/client";
import { createApiClient } from "@/infra/api-client";
import { API_URL } from "@/shared/config/app.config";
import type {
  AssistantAnswer,
  AssistantFailure,
  AssistantFailureKind,
  AssistantOutcome,
  AssistantQuestion,
} from "@/domains/finance/types/assistant-thread.types";

type AssistantFile = InferRequestType<
  ReturnType<typeof createApiClient>["assistant"]["messages"]["$post"]
>["form"]["file"];

export type ConfirmOutcome = { ok: true; message: string } | { ok: false; message: string };

export async function askAssistant(
  question: AssistantQuestion,
  token: string | null,
  client = createApiClient(API_URL),
): Promise<AssistantOutcome> {
  if (token === null) return { ok: false, message: "Entre para usar o assistente." };
  if (question.message.trim() === "" && question.file === null) {
    return { ok: false, message: "Escreva uma mensagem ou anexe um PDF." };
  }
  if (question.file !== null && question.accountId === null) {
    return { ok: false, message: "Escolha a conta do extrato." };
  }
  try {
    const response = await client.assistant.messages.$post(
      {
        form: {
          message: question.message,
          file: question.file === null ? undefined : (question.file as unknown as AssistantFile),
          account_id: question.accountId ?? undefined,
          card_id: question.cardId ?? undefined,
          statement_period: question.statementPeriod ?? undefined,
        },
      },
      { headers: { Authorization: `Bearer ${token}` } },
    );
    if (!response.ok) return failureOf(response.status);
    const body = (await response.json()) as { reply: string; import_id: string | null };
    return { ok: true, value: { reply: body.reply, importId: body.import_id } satisfies AssistantAnswer };
  } catch {
    return failureOf(NETWORK_FAILURE);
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
  transient: "A IA não respondeu. Tente novamente.",
  quota: "Seu limite de uso da IA foi atingido. Tente mais tarde.",
  application: "Algo deu errado. Entre em contato com a administração.",
  account: "Conta não encontrada. Escolha outra conta.",
  rejected: "Não consegui ler o extrato.",
};
