export interface AssistantQuestion {
  message: string;
  file: File | null;
  accountId: string | null;
  cardId: string | null;
  statementPeriod: string | null;
  conversationId?: string | null;
}

export interface AssistantAnswer {
  reply: string;
  importId: string | null;
  conversationId: string;
}

export interface AssistantConversationItem {
  id: string;
  title: string;
  updatedAt: string;
}

export interface AssistantStoredMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
}

export interface AssistantConversationDetail {
  id: string;
  title: string;
  messages: AssistantStoredMessage[];
}

export type AssistantFailureKind = "transient" | "quota" | "application" | "account" | "rejected" | "cancelled";

export interface AssistantFailure {
  ok: false;
  message: string;
  kind?: AssistantFailureKind;
}

export type AssistantOutcome = { ok: true; value: AssistantAnswer } | AssistantFailure;

export type AssistantMode = "questions" | "extraction";

export type AssistantMessageState =
  | "sent"
  | "thinking"
  | "tool"
  | "reply"
  | "awaiting"
  | "saved"
  | "dismissed"
  | "error";

export type AssistantStreamEvent = { kind: "status"; stage: "thinking" | "tool" } | { kind: "delta"; text: string };

export interface AssistantMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  time: string;
  attachment: string | null;
  importId: string | null;
  state: AssistantMessageState;
  notice: string | null;
  retry: AssistantQuestion | null;
}
