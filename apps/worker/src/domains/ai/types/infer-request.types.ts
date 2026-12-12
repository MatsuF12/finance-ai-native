import { z } from "zod";

export const inferRequestSchema = z.object({
  prompt: z.string().trim().min(1),
});

export type InferRequest = z.infer<typeof inferRequestSchema>;
