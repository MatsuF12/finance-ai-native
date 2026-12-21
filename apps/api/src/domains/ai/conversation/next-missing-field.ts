import type { CardDraft } from "@/domains/ai/conversation/card-intent.types";

export const CARD_FIELD_ORDER = ["name", "issuer", "closingDay", "dueDay"] as const;

export type RequiredCardField = (typeof CARD_FIELD_ORDER)[number];

export function nextMissingField(draft: CardDraft): RequiredCardField | null {
  return CARD_FIELD_ORDER.find((field) => draft[field] === undefined) ?? null;
}
