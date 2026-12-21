import { describe, expect, it } from "vitest";
import { resolveGuardRedirect, resolveNextPath, withReturnPath } from "@/domains/auth/utils/route-access.util";

describe("resolveGuardRedirect", () => {
  it("sends a visitor without a session to the login screen, except on the public auth pages", () => {
    expect(resolveGuardRedirect("/accounts", false)).toBe("/login");
    expect(resolveGuardRedirect("/reset-password", false)).toBeNull();
  });

  it("sends a signed-in user away from the login screen", () => {
    expect(resolveGuardRedirect("/login", true)).toBe("/");
    expect(resolveGuardRedirect("/accounts", true)).toBeNull();
  });

  it("keeps a session-expired login on the login screen, so a leftover cookie cannot loop it back", () => {
    expect(resolveGuardRedirect("/login", true, "sessao-expirada")).toBeNull();
    expect(resolveGuardRedirect("/login", true, "outro")).toBe("/");
  });
});

describe("withReturnPath", () => {
  it("sends a visitor to the login screen with the page they wanted", () => {
    expect(withReturnPath("/login", "/accounts/a1?tab=2")).toBe("/login?next=%2Faccounts%2Fa1%3Ftab%3D2");
  });

  it("leaves other targets and the dashboard alone", () => {
    expect(withReturnPath("/login", "/")).toBe("/login");
    expect(withReturnPath("/", "/budget")).toBe("/");
  });
});

describe("resolveNextPath", () => {
  it("keeps same-origin paths", () => {
    expect(resolveNextPath("/budget")).toBe("/budget");
  });

  it("falls back to the dashboard for anything that leaves the origin", () => {
    expect(resolveNextPath(null)).toBe("/");
    expect(resolveNextPath("https://evil.example")).toBe("/");
    expect(resolveNextPath("//evil.example")).toBe("/");
    expect(resolveNextPath("/\\evil.example")).toBe("/");
  });

  it("rejects control characters that browsers strip from URLs", () => {
    expect(resolveNextPath("/\t/evil.example")).toBe("/");
    expect(resolveNextPath("/\n/evil.example")).toBe("/");
  });

  it("keeps the query string and hash of a same-origin path", () => {
    expect(resolveNextPath("/accounts?x=1")).toBe("/accounts?x=1");
    expect(resolveNextPath("/ok")).toBe("/ok");
  });
});
