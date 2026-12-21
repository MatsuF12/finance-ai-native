import { z } from "zod";

export interface Config {
  databaseUrl: string;
  supabaseUrl: string;
  port: number;
  webOrigin?: string;
  workerSecret?: string;
  cronSecret?: string;
  trustProxy: boolean;
  workerBaseUrl?: string;
  r2?: { accountId: string; bucket: string; accessKeyId: string; secretAccessKey: string };
  perfLogs: boolean;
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
const DEV_WEB_ORIGIN = "http://localhost:3000";
const MIN_SECRET_LENGTH = 32;
const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

const R2_KEYS = ["R2_ACCOUNT_ID", "R2_BUCKET", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY"] as const;

const optionalVar = z.preprocess((value) => (value === "" ? undefined : value), z.string().min(1).optional());

const envShape = z.object({
  DATABASE_URL: z.string().min(1),
  SUPABASE_URL: z.string().refine((value) => isExactOrigin(value, true), "must be one https origin, no path"),
  PORT: z.coerce.number().int().positive().default(DEFAULT_PORT),
  WEB_ORIGIN: optionalVar,
  R2_ACCOUNT_ID: optionalVar,
  R2_BUCKET: optionalVar,
  R2_ACCESS_KEY_ID: optionalVar,
  R2_SECRET_ACCESS_KEY: optionalVar,
  WORKER_SHARED_SECRET: optionalVar,
  CRON_SECRET: optionalVar,
  TRUST_PROXY: z.preprocess((value) => (value === "" ? undefined : value), z.enum(["0", "1", "true", "false"]).optional()),
  WORKER_BASE_URL: optionalVar,
  PERF_LOGS: optionalVar,
  NODE_ENV: z.string().optional(),
});

type RawEnv = z.infer<typeof envShape>;

const configSchema = envShape
  .superRefine((env, ctx) => {
    checkR2(env, ctx);
    checkWebOrigin(env, ctx);
    if (env.NODE_ENV === "production") checkProductionSettings(env, ctx);
  })
  .transform((env) => ({
    databaseUrl: env.DATABASE_URL,
    supabaseUrl: env.SUPABASE_URL,
    port: env.PORT,
    webOrigin: env.WEB_ORIGIN ?? (env.NODE_ENV === "production" ? undefined : DEV_WEB_ORIGIN),
    workerSecret: env.WORKER_SHARED_SECRET,
    cronSecret: env.CRON_SECRET,
    trustProxy: trustProxyFrom(env.TRUST_PROXY),
    workerBaseUrl: env.WORKER_BASE_URL,
    r2: toR2Config(env),
    perfLogs: env.PERF_LOGS === "1" && env.NODE_ENV !== "production",
  }));

function checkR2(env: RawEnv, ctx: z.RefinementCtx): void {
  const anySet = R2_KEYS.some((key) => env[key] !== undefined);
  const production = env.NODE_ENV === "production";
  if (!anySet && !production) return;
  for (const key of R2_KEYS) {
    if (env[key] === undefined) {
      const message = anySet ? "required when any R2_* variable is set" : "required when NODE_ENV is production";
      ctx.addIssue({ code: "custom", path: [key], message });
    }
  }
}

function checkWebOrigin(env: RawEnv, ctx: z.RefinementCtx): void {
  if (env.WEB_ORIGIN === undefined) return;
  if (!isExactOrigin(env.WEB_ORIGIN, env.NODE_ENV === "production")) {
    ctx.addIssue({
      code: "custom",
      path: ["WEB_ORIGIN"],
      message: "must be one origin such as https://financial.example.com (no path, no trailing slash)",
    });
  }
}

function checkProductionSettings(env: RawEnv, ctx: z.RefinementCtx): void {
  const secrets = ["CRON_SECRET", "WORKER_SHARED_SECRET"] as const;
  for (const key of secrets) {
    const value = env[key];
    if (value === undefined) {
      ctx.addIssue({ code: "custom", path: [key], message: "required when NODE_ENV is production" });
    } else if (value.length < MIN_SECRET_LENGTH) {
      ctx.addIssue({ code: "custom", path: [key], message: `at least ${MIN_SECRET_LENGTH} characters` });
    }
  }
  if (env.CRON_SECRET !== undefined && env.CRON_SECRET === env.WORKER_SHARED_SECRET) {
    ctx.addIssue({ code: "custom", path: ["CRON_SECRET"], message: "must differ from WORKER_SHARED_SECRET (ADR-046)" });
  }
  if (env.WEB_ORIGIN === undefined) {
    ctx.addIssue({ code: "custom", path: ["WEB_ORIGIN"], message: "required when NODE_ENV is production" });
  }
  if (env.WORKER_BASE_URL === undefined) {
    ctx.addIssue({ code: "custom", path: ["WORKER_BASE_URL"], message: "required when NODE_ENV is production" });
  } else if (!isExactOrigin(env.WORKER_BASE_URL, true)) {
    ctx.addIssue({
      code: "custom",
      path: ["WORKER_BASE_URL"],
      message: "must be https and not loopback in production",
    });
  }
}

function toR2Config(env: RawEnv): Config["r2"] {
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

export function trustProxyFrom(value: string | undefined): boolean {
  return value === "1" || value === "true";
}

function isExactOrigin(value: string, production: boolean): boolean {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.origin !== value) return false;
  const loopback = LOOPBACK_HOSTS.has(url.hostname);
  if (production) return url.protocol === "https:" && !loopback;
  return url.protocol === "https:" || (url.protocol === "http:" && loopback);
}
