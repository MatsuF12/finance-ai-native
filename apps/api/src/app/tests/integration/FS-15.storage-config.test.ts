import { describe, expect, it } from "vitest";
import { loadConfig } from "@/app";
import { selectObjectStorage } from "@/infra/storage";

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
};
const R2_ENV = {
  R2_ACCOUNT_ID: "acc123",
  R2_BUCKET: "finance-pdfs",
  R2_ACCESS_KEY_ID: "key",
  R2_SECRET_ACCESS_KEY: "secret",
};

describe("FS-15: object storage is selected from R2 settings", () => {
  it("uses the in-memory adapter when no R2_* variable is set", () => {
    const storage = selectObjectStorage(loadConfig(BASE_ENV).r2);

    expect("keys" in storage).toBe(true);
  });

  it("uses the R2 adapter when all R2_* variables are set", () => {
    const storage = selectObjectStorage(loadConfig({ ...BASE_ENV, ...R2_ENV }).r2);

    expect("keys" in storage).toBe(false);
  });

  it("treats empty R2_* variables as unset", () => {
    const emptyR2 = { R2_ACCOUNT_ID: "", R2_BUCKET: "", R2_ACCESS_KEY_ID: "", R2_SECRET_ACCESS_KEY: "" };

    expect(loadConfig({ ...BASE_ENV, ...emptyR2 }).r2).toBeUndefined();
    expect(() => loadConfig({ ...BASE_ENV, ...R2_ENV, R2_BUCKET: "" })).toThrow(/R2_BUCKET: required/);
  });

  it("fails fast with a clear message when R2 settings are partial", () => {
    expect(() => loadConfig({ ...BASE_ENV, R2_BUCKET: "finance-pdfs" })).toThrow(
      /Invalid configuration:\nR2_ACCOUNT_ID: required when any R2_\* variable is set/,
    );
  });

  it("FS-15 negative test: production without R2 settings fails at boot with a clear message", () => {
    expect(() => loadConfig({ ...BASE_ENV, NODE_ENV: "production" })).toThrow(
      /Invalid configuration:\nR2_ACCOUNT_ID: required when NODE_ENV is production/,
    );
  });

  it("uses R2 in production when all R2_* variables are set", () => {
    const storage = selectObjectStorage(loadConfig({ ...PRODUCTION_ENV, ...R2_ENV }).r2);

    expect("keys" in storage).toBe(false);
  });

  it.each(["development", "test"])("allows in-memory storage without R2 settings in %s", (nodeEnv) => {
    const config = loadConfig({ ...BASE_ENV, NODE_ENV: nodeEnv });

    expect(config.r2).toBeUndefined();
    expect("keys" in selectObjectStorage(config.r2)).toBe(true);
  });
});
