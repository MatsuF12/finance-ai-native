import { z } from "zod";

export interface Config {
  databaseUrl: string;
  supabaseJwtSecret: string;
  port: number;
  workerSecret?: string;
  cronSecret?: string;
  workerBaseUrl?: string;
  r2?: { accountId: string; bucket: string; accessKeyId: string; secretAccessKey: string };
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

const R2_KEYS = ["R2_ACCOUNT_ID", "R2_BUCKET", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY"] as const;

// Empty strings (as left by .env.example) count as unset.
const optionalVar = z.preprocess((value) => (value === "" ? undefined : value), z.string().min(1).optional());

const configSchema = z
  .object({
    DATABASE_URL: z.string().min(1),
    SUPABASE_JWT_SECRET: z.string().min(1),
    PORT: z.coerce.number().int().positive().default(DEFAULT_PORT),
    R2_ACCOUNT_ID: optionalVar,
    R2_BUCKET: optionalVar,
    R2_ACCESS_KEY_ID: optionalVar,
    R2_SECRET_ACCESS_KEY: optionalVar,
    WORKER_SHARED_SECRET: optionalVar,
    CRON_SECRET: optionalVar,
    WORKER_BASE_URL: optionalVar,
    NODE_ENV: z.string().optional(),
  })
  .superRefine((env, ctx) => {
    const anySet = R2_KEYS.some((key) => env[key] !== undefined);
    const production = env.NODE_ENV === "production";
    if (!anySet && !production) return;
    for (const key of R2_KEYS) {
      if (env[key] === undefined) {
        const message = anySet ? "required when any R2_* variable is set" : "required when NODE_ENV is production";
        ctx.addIssue({ code: "custom", path: [key], message });
      }
    }
  })
  .transform((env) => ({
    databaseUrl: env.DATABASE_URL,
    supabaseJwtSecret: env.SUPABASE_JWT_SECRET,
    port: env.PORT,
    workerSecret: env.WORKER_SHARED_SECRET,
    cronSecret: env.CRON_SECRET,
    workerBaseUrl: env.WORKER_BASE_URL,
    r2: toR2Config(env),
  }));

// Settings are all-or-none; superRefine has already rejected partial sets.
function toR2Config(env: Partial<Record<(typeof R2_KEYS)[number], string>>): Config["r2"] {
  const { R2_ACCOUNT_ID, R2_BUCKET, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY } = env;
  if (R2_ACCOUNT_ID === undefined || R2_BUCKET === undefined) return undefined;
  if (R2_ACCESS_KEY_ID === undefined || R2_SECRET_ACCESS_KEY === undefined) return undefined;
  return {
    accountId: R2_ACCOUNT_ID,
    bucket: R2_BUCKET,
    accessKeyId: R2_ACCESS_KEY_ID,
    secretAccessKey: R2_SECRET_ACCESS_KEY,
  };
}
