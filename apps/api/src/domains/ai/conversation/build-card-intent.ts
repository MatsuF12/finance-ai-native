import type { ZodError } from "zod";
import { cardDraftSchema, cardIntentSchema, type CardIntent } from "@/domains/ai/conversation/card-intent.types";
import { nextMissingField, type RequiredCardField } from "@/domains/ai/conversation/next-missing-field";

export type CardIntentBuild =
  | { status: "incomplete"; missing: RequiredCardField }
  | { status: "invalid"; field: string }
  | { status: "ready"; preview: CardIntent };

export function buildCardIntent(draft: unknown): CardIntentBuild {
  const partial = cardDraftSchema.safeParse(draft);
  if (!partial.success) return invalidOf(partial.error);

  const missing = nextMissingField(partial.data);
  if (missing !== null) return { status: "incomplete", missing };

  const complete = cardIntentSchema.safeParse(partial.data);
  if (!complete.success) return invalidOf(complete.error);
  return { status: "ready", preview: complete.data };
}

function invalidOf(error: ZodError): CardIntentBuild {
  return { status: "invalid", field: String(error.issues[0]?.path[0] ?? "draft") };
}
