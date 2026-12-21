import type { ConfirmOutcome } from "@/domains/finance/hooks/use-assistant";
import type {
  AssistantAnswer,
  AssistantFailure,
  AssistantMessage,
  AssistantQuestion,
  AssistantStoredMessage,
  AssistantStreamEvent,
} from "@/domains/finance/types/assistant-thread.types";

export function pendingMessageOf(): AssistantMessage {
  return { ...baseMessage("assistant"), state: "thinking" };
}

export function streamedMessageOf(message: AssistantMessage, event: AssistantStreamEvent): AssistantMessage {
  // Status novo descarta texto anterior (ex.: prefácio antes de uma consulta de ferramenta).
  if (event.kind === "status") return { ...message, state: event.stage, text: "" };
  return { ...message, state: "reply", text: message.text + event.text };
}

export function stoppedMessageOf(message: AssistantMessage): AssistantMessage {
  return { ...message, state: "reply", notice: "Resposta interrompida." };
}

export function userMessageOf(question: AssistantQuestion): AssistantMessage {
  return {
    ...baseMessage("user"),
    text: question.message,
    attachment: question.file?.name ?? null,
    state: "sent",
  };
}

export function replyMessageOf(answer: AssistantAnswer): AssistantMessage {
  return {
    ...baseMessage("assistant"),
    text: answer.reply,
    importId: answer.importId,
    state: answer.importId === null ? "reply" : "awaiting",
  };
}

export function errorMessageOf(failure: AssistantFailure, question: AssistantQuestion): AssistantMessage {
  return {
    ...baseMessage("assistant"),
    text: failure.message,
    state: "error",
    retry: failure.kind === "transient" ? question : null,
  };
}

export function storedMessageOf(message: AssistantStoredMessage): AssistantMessage {
  return {
    ...baseMessage(message.role),
    id: message.id,
    text: message.content,
    time: new Date(message.createdAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }),
    state: message.role === "user" ? "sent" : "reply",
  };
}

export function confirmedMessageOf(message: AssistantMessage, outcome: ConfirmOutcome): AssistantMessage {
  if (!outcome.ok) return { ...message, notice: outcome.message };
  return { ...message, state: "saved", notice: outcome.message };
}

export function dismissedMessageOf(message: AssistantMessage): AssistantMessage {
  return { ...message, state: "dismissed", notice: "Cancelado. Nada foi salvo." };
}

function baseMessage(role: AssistantMessage["role"]): AssistantMessage {
  return {
    id: crypto.randomUUID(),
    role,
    text: "",
    time: new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }),
    attachment: null,
    importId: null,
    state: "reply",
    notice: null,
    retry: null,
  };
}
