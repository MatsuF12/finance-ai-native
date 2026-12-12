import { z } from "zod";

export const userIdentitySchema = z.object({ id: z.uuid(), email: z.email() });

export type UserIdentity = z.output<typeof userIdentitySchema>;
