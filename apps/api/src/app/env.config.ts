import { z } from "zod";

export interface Config {
  databaseUrl: string;
  supabaseJwtSecret: string;
  port: number;
}

export function loadConfig(env: Record<string, string | undefined>): Config {
  const result = configSchema.safeParse(env);
  if (!result.success) {
    const problems = result.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`);
    throw new Error(`Invalid configuration:\n${problems.join("\n")}`);
  }
  return result.data;
}

const DEFAULT_PORT = 3001;

const configSchema = z
  .object({
    DATABASE_URL: z.string().min(1),
    SUPABASE_JWT_SECRET: z.string().min(1),
    PORT: z.coerce.number().int().positive().default(DEFAULT_PORT),
  })
  .transform((env) => ({
    databaseUrl: env.DATABASE_URL,
    supabaseJwtSecret: env.SUPABASE_JWT_SECRET,
    port: env.PORT,
  }));
