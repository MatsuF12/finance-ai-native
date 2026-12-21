import { describe, expect, it } from "vitest";
import { loadConfig } from "@/app";

const BASE_ENV = {
  DATABASE_URL: "postgres://localhost/test",
  SUPABASE_URL: "https://example-project.supabase.co",
};
const PRODUCTION_ENV = {
  ...BASE_ENV,
  NODE_ENV: "production",
  CRON_SECRET: "production-cron-secret-with-more-than-32-characters",
  WORKER_SHARED_SECRET: "production-worker-secret-with-more-than-32-characters",
  WORKER_BASE_URL: "https://worker.example.com",
  WEB_ORIGIN: "https://financial.example.com",
  R2_ACCOUNT_ID: "acc123",
  R2_BUCKET: "finance-pdfs",
  R2_ACCESS_KEY_ID: "key",
  R2_SECRET_ACCESS_KEY: "secret",
};

describe("env config: web origin and production settings", () => {
  it("defaults the web origin to the local dev server outside production", () => {
    expect(loadConfig(BASE_ENV).webOrigin).toBe("http://localhost:3000");
    expect(loadConfig({ ...BASE_ENV, WEB_ORIGIN: "" }).webOrigin).toBe("http://localhost:3000");
  });

  it("accepts a production environment with separate secrets and https links", () => {
    const config = loadConfig(PRODUCTION_ENV);

    expect(config.webOrigin).toBe("https://financial.example.com");
    expect(config.supabaseUrl).toBe("https://example-project.supabase.co");
    expect(config.cronSecret).toBe(PRODUCTION_ENV.CRON_SECRET);
    expect(config.workerBaseUrl).toBe("https://worker.example.com");
  });

  it("refuses a web origin with a path or a trailing slash", () => {
    expect(() => loadConfig({ ...PRODUCTION_ENV, WEB_ORIGIN: "https://financial.example.com/" })).toThrow(
      /WEB_ORIGIN: must be one origin/,
    );
    expect(() => loadConfig({ ...BASE_ENV, WEB_ORIGIN: "https://financial.example.com/app" })).toThrow(
      /WEB_ORIGIN: must be one origin/,
    );
  });

  it("refuses a Supabase URL that is not a bare https origin", () => {
    expect(() => loadConfig({ ...BASE_ENV, SUPABASE_URL: "http://example-project.supabase.co" })).toThrow(
      /SUPABASE_URL: must be one https origin/,
    );
    expect(() => loadConfig({ ...BASE_ENV, SUPABASE_URL: "https://example-project.supabase.co/auth/v1" })).toThrow(
      /SUPABASE_URL: must be one https origin/,
    );
  });

  it("refuses production without a cron secret", () => {
    expect(() => loadConfig({ ...PRODUCTION_ENV, CRON_SECRET: undefined })).toThrow(
      /CRON_SECRET: required when NODE_ENV is production/,
    );
  });

  it("refuses a cron secret equal to the worker secret (ADR-046)", () => {
    expect(() => loadConfig({ ...PRODUCTION_ENV, CRON_SECRET: PRODUCTION_ENV.WORKER_SHARED_SECRET })).toThrow(
      /CRON_SECRET: must differ from WORKER_SHARED_SECRET/,
    );
  });

  it("refuses short secrets in production", () => {
    expect(() => loadConfig({ ...PRODUCTION_ENV, WORKER_SHARED_SECRET: "short" })).toThrow(
      /WORKER_SHARED_SECRET: at least 32 characters/,
    );
  });

  it("refuses a worker link that is plain http or loopback in production", () => {
    expect(() => loadConfig({ ...PRODUCTION_ENV, WORKER_BASE_URL: "http://worker.example.com" })).toThrow(
      /WORKER_BASE_URL: must be https and not loopback/,
    );
    expect(() => loadConfig({ ...PRODUCTION_ENV, WORKER_BASE_URL: "https://localhost:8787" })).toThrow(
      /WORKER_BASE_URL: must be https and not loopback/,
    );
  });
});
