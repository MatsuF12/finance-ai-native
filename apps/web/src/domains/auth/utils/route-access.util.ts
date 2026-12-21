import { SESSION_EXPIRED_REASON } from "@/shared/config/app.config";

export function resolveGuardRedirect(
  pathname: string,
  authenticated: boolean,
  loginReason: string | null = null,
): string | null {
  if (!authenticated && !PUBLIC_AUTH_PATHS.includes(pathname)) return "/login";
  if (authenticated && pathname === "/login" && loginReason !== SESSION_EXPIRED_REASON) return "/";
  return null;
}

export function withReturnPath(target: string, returnPath: string): string {
  if (target !== "/login" || returnPath === "/") return target;
  return `/login?next=${encodeURIComponent(returnPath)}`;
}

export function resolveNextPath(value: string | null): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return "/";
  return value;
}

const PUBLIC_AUTH_PATHS: readonly string[] = ["/login", "/forgot-password", "/reset-password", "/auth/callback"];
