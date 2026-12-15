import { useState } from "react";
import type { InferRequestType } from "hono/client";
import { createApiClient } from "@/infra/api-client";
import { API_URL } from "@/shared/config/app.config";

// The API build types File as Node's buffer.File. The browser File is the same upload at runtime.
type AssistantFile = InferRequestType<
  ReturnType<typeof createApiClient>["assistant"]["messages"]["$post"]
>["form"]["file"];

export interface AssistantQuestion {
  message: string;
  file: File | null;
  accountId: string | null;
}

export interface AssistantAnswer {
  reply: string;
  importId: string | null;
}

export type AssistantOutcome = { ok: true; value: AssistantAnswer } | { ok: false; message: string };
export type ConfirmOutcome = { ok: true; message: string } | { ok: false; message: string };

export function useAssistant(token: string | null) {
  const [answer, setAnswer] = useState<AssistantAnswer | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function ask(question: AssistantQuestion) {
    setPending(true);
    const outcome = await askAssistant(question, token);
    setPending(false);
    if (!outcome.ok) {
      setMessage(outcome.message);
      return;
    }
    setMessage(null);
    setAnswer(outcome.value);
  }

  async function confirm(importId: string) {
    setPending(true);
    const outcome = await confirmAssistantImport(importId, token);
    setPending(false);
    setMessage(outcome.message);
    if (outcome.ok) setAnswer((current) => (current === null ? null : { ...current, importId: null }));
  }

  return { answer, message, pending, ask, confirm };
}

// A PDF needs the account it is dropped on (FS-48). The API never guesses the bank from the file.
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
        },
      },
      { headers: { Authorization: `Bearer ${token}` } },
    );
    if (!response.ok) return { ok: false, message: "Não consegui processar sua mensagem." };
    const body = (await response.json()) as { reply: string; import_id: string | null };
    return { ok: true, value: { reply: body.reply, importId: body.import_id } };
  } catch {
    return { ok: false, message: "Não consegui processar sua mensagem." };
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
      { headers: { Authorization: `Bearer ${token}` } },
    );
    if (!response.ok) return { ok: false, message: "Não foi possível confirmar a importação." };
    const body = (await response.json()) as { line_count: number };
    return { ok: true, message: `${body.line_count} lançamento(s) confirmado(s).` };
  } catch {
    return { ok: false, message: "Não foi possível confirmar a importação." };
  }
}
