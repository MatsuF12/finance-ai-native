export interface AssistantQuestion {
  message: string;
  file: File | null;
  accountId: string | null;
  cardId: string | null;
  statementPeriod: string | null;
}

export interface AssistantAnswer {
  reply: string;
  importId: string | null;
}

export type AssistantFailureKind = "transient" | "quota" | "application" | "account" | "rejected";

export interface AssistantFailure {
  ok: false;
  message: string;
  kind?: AssistantFailureKind;
}

export type AssistantOutcome = { ok: true; value: AssistantAnswer } | AssistantFailure;

export type AssistantMode = "questions" | "extraction";

export type AssistantMessageState = "sent" | "reply" | "awaiting" | "saved" | "dismissed" | "error";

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
