import { describe, expect, it } from "vitest";
import {
  assertPublicAnonKey,
  isLoopbackUrl,
  resolveApiUrl,
  resolveMockAuth,
  resolvePublicOrigin,
} from "@/shared/config/web-env.config";

function keyWithRole(role: string): string {
  const payload = Buffer.from(JSON.stringify({ role, iss: "supabase" })).toString("base64url");
  return `eyJhbGciOiJIUzI1NiJ9.${payload}.signature`;
}

describe("resolveApiUrl", () => {
  it("uses the local API in development when nothing is set", () => {
    expect(resolveApiUrl(undefined, "development")).toBe("http://localhost:3001");
  });

  it("requires NEXT_PUBLIC_API_URL in production", () => {
    expect(() => resolveApiUrl(undefined, "production")).toThrow("NEXT_PUBLIC_API_URL é obrigatória em produção");
  });

  it("accepts an https origin in production", () => {
    expect(resolveApiUrl("https://api-backoffice.example.com", "production")).toBe(
      "https://api-backoffice.example.com",
    );
  });

  it.each([
    ["a trailing slash", "https://api.example.com/", "deve ser só a origem"],
    ["a path", "https://api.example.com/v1", "deve ser só a origem"],
    ["plain http", "http://api.example.com", "precisa ser https"],
    ["loopback", "http://localhost:3001", "precisa ser https"],
  ])("refuses %s in production", (_label, value, message) => {
    expect(() => resolveApiUrl(value, "production")).toThrow(message);
  });

  it("accepts loopback http outside production and refuses a plain remote http", () => {
    expect(resolveApiUrl("http://127.0.0.1:3001", "development")).toBe("http://127.0.0.1:3001");
    expect(() => resolveApiUrl("http://api.example.com", "development")).toThrow("só aceita http em loopback");
  });
});

describe("resolvePublicOrigin", () => {
  it("requires the Supabase URL and checks its shape", () => {
    expect(() => resolvePublicOrigin("NEXT_PUBLIC_SUPABASE_URL", undefined, "production")).toThrow("é obrigatória");
    expect(() => resolvePublicOrigin("NEXT_PUBLIC_SUPABASE_URL", "https://x.supabase.co/", "production")).toThrow();
    expect(resolvePublicOrigin("NEXT_PUBLIC_SUPABASE_URL", "https://x.supabase.co", "production")).toBe(
      "https://x.supabase.co",
    );
  });
});

describe("resolveMockAuth", () => {
  it("stays off unless the flag is exactly 1", () => {
    expect(resolveMockAuth(undefined, "development", "http://localhost:3001")).toBe(false);
    expect(resolveMockAuth("true", "development", "http://localhost:3001")).toBe(false);
  });

  it("turns on in development with a loopback API", () => {
    expect(resolveMockAuth("1", "development", "http://localhost:3001")).toBe(true);
  });

  it("refuses mock outside development, including production builds", () => {
    expect(() => resolveMockAuth("1", "production", "http://localhost:3001")).toThrow(
      "só vale com NODE_ENV=development",
    );
    expect(() => resolveMockAuth("1", "test", "http://localhost:3001")).toThrow("só vale com NODE_ENV=development");
  });

  it("refuses mock when the API is not loopback, so the simulated token never reaches a real API", () => {
    expect(() => resolveMockAuth("1", "development", "https://api.example.com")).toThrow(
      "exige NEXT_PUBLIC_API_URL em loopback",
    );
  });
});

describe("assertPublicAnonKey", () => {
  it("accepts an anon key", () => {
    const key = keyWithRole("anon");
    expect(assertPublicAnonKey(key)).toBe(key);
  });

  it("accepts a non-JWT publishable key", () => {
    expect(assertPublicAnonKey("sb_publishable_example")).toBe("sb_publishable_example");
  });

  it("refuses a service_role key in the browser", () => {
    expect(() => assertPublicAnonKey(keyWithRole("service_role"))).toThrow("é uma chave service_role");
  });
});

describe("isLoopbackUrl", () => {
  it("recognises localhost, 127.0.0.1 and IPv6 loopback only", () => {
    expect(isLoopbackUrl("http://localhost:3001")).toBe(true);
    expect(isLoopbackUrl("http://127.0.0.1:54321")).toBe(true);
    expect(isLoopbackUrl("http://[::1]:3001")).toBe(true);
    expect(isLoopbackUrl("https://api.example.com")).toBe(false);
    expect(isLoopbackUrl("not a url")).toBe(false);
  });
});
