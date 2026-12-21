import { describe, expect, it } from "vitest";
import {
  buildContentSecurityPolicy,
  buildSecurityHeaderRules,
  NO_STORE_SOURCE,
} from "@/shared/config/security-headers.config";

const PRODUCTION = {
  apiUrl: "https://api-backoffice.example.com",
  supabaseUrl: "https://project.supabase.co",
  production: true,
  nonce: "c2VjcmV0LW5vbmNl",
};

function headerValue(
  rules: ReturnType<typeof buildSecurityHeaderRules>,
  key: string,
  source = "/:path*",
): string | undefined {
  return rules.find((rule) => rule.source === source)?.headers.find((header) => header.key === key)?.value;
}

describe("security headers", () => {
  it("blocks framing and limits connections to the API and Supabase origins", () => {
    const csp = buildContentSecurityPolicy(PRODUCTION);

    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("connect-src 'self' https://api-backoffice.example.com https://project.supabase.co");
    expect(csp).toContain("object-src 'none'");
    expect(csp).not.toContain("'unsafe-eval'");
  });

  it("allows inline scripts only with the request nonce, never unsafe-inline", () => {
    const csp = buildContentSecurityPolicy(PRODUCTION);

    expect(csp).toContain("script-src 'self' 'nonce-c2VjcmV0LW5vbmNl';");
    expect(csp).not.toMatch(/script-src[^;]*'unsafe-inline'/);
  });

  it("keeps the CSP out of the static headers, since it needs a per-request nonce", () => {
    const rules = buildSecurityHeaderRules(PRODUCTION);

    expect(headerValue(rules, "Content-Security-Policy")).toBeUndefined();
  });

  it("allows eval only in development, for the Next.js dev tools", () => {
    expect(buildContentSecurityPolicy({ ...PRODUCTION, production: false })).toContain("'unsafe-eval'");
  });

  it("sends the framing, sniffing and referrer headers, and HSTS only in production", () => {
    const rules = buildSecurityHeaderRules(PRODUCTION);

    expect(headerValue(rules, "X-Frame-Options")).toBe("DENY");
    expect(headerValue(rules, "X-Content-Type-Options")).toBe("nosniff");
    expect(headerValue(rules, "Referrer-Policy")).toBe("strict-origin-when-cross-origin");
    expect(headerValue(rules, "Strict-Transport-Security")).toBe("max-age=31536000");

    const dev = buildSecurityHeaderRules({ ...PRODUCTION, production: false });
    expect(headerValue(dev, "Strict-Transport-Security")).toBeUndefined();
  });

  it("marks personal-data pages no-store and leaves build assets out of that rule", () => {
    const rules = buildSecurityHeaderRules(PRODUCTION);

    expect(headerValue(rules, "Cache-Control", NO_STORE_SOURCE)).toBe("no-store");
    expect(NO_STORE_SOURCE).toContain("_next/static");
    expect(NO_STORE_SOURCE).toContain("_next/image");
  });
});
