import { afterEach, describe, expect, it, vi } from "vitest";

describe("app config", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("accepts the canonical host in NEXT_PUBLIC_APP_URL", async () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://financial.matsuf.dev");

    const { APP_URL } = await import("@/shared/config/app.config");

    expect(APP_URL).toBe("https://financial.matsuf.dev");
  });

  it("throws when NEXT_PUBLIC_APP_URL points elsewhere", async () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://example.com");

    await expect(import("@/shared/config/app.config")).rejects.toThrow("the canonical host is fixed");
  });
});
