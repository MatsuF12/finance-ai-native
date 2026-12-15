import { z } from "zod";

const MAX_MESSAGE_LENGTH = 2000;

// A message is text, a PDF, or both. The attachment decides the context (FS-31).
export const assistantMessageFormSchema = z
  .object({
    message: z.string().trim().max(MAX_MESSAGE_LENGTH).default(""),
    file: z.instanceof(File).optional(),
    account_id: z.uuid().optional(),
  })
  .refine((form) => form.file !== undefined || form.message.length > 0, {
    message: "send a message or a PDF",
  })
  // The bank is the account the user drops the PDF on, never a guess from its content (FS-48).
  .refine((form) => form.file === undefined || form.account_id !== undefined, {
    message: "account_id is required with a PDF",
    path: ["account_id"],
  });

export const assistantImportParamSchema = z.object({ id: z.uuid() });

export type AssistantMessageForm = z.output<typeof assistantMessageFormSchema>;
