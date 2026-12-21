import { z } from "zod";

const toolCallSchema = z.object({ id: z.string(), name: z.string(), arguments: z.string() });

const chatMessageSchema = z.discriminatedUnion("role", [
  z.object({ role: z.literal("system"), content: z.string().trim().min(1) }),
  z.object({ role: z.literal("user"), content: z.string().trim().min(1) }),
  z.object({ role: z.literal("assistant"), toolCalls: z.array(toolCallSchema).min(1) }),
  z.object({ role: z.literal("tool"), toolCallId: z.string(), name: z.string(), content: z.string() }),
]);

const toolSpecSchema = z.object({
  name: z.string().min(1),
  description: z.string(),
  parameters: z.record(z.string(), z.unknown()),
});

export const inferRequestSchema = z.object({
  messages: z.array(chatMessageSchema).min(1),
  tools: z.array(toolSpecSchema).optional(),
});

export type InferRequest = z.infer<typeof inferRequestSchema>;
export type ChatMessage = z.infer<typeof chatMessageSchema>;
export type ToolSpec = z.infer<typeof toolSpecSchema>;
export type ToolCall = z.infer<typeof toolCallSchema>;
