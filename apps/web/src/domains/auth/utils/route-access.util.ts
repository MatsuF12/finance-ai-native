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
  if (!value || !value.startsWith("/") || UNSAFE_NEXT_CHARACTERS.test(value)) return "/";
  let target: URL;
  try {
    target = new URL(value, SAFE_BASE_ORIGIN);
  } catch {
    return "/";
  }
  if (target.origin !== SAFE_BASE_ORIGIN) return "/";
  return `${target.pathname}${target.search}${target.hash}`;
}

const SAFE_BASE_ORIGIN = "https://same-origin.invalid";
const UNSAFE_NEXT_CHARACTERS = /[\p{Cc}\\]/u;

const PUBLIC_AUTH_PATHS: readonly string[] = ["/login", "/forgot-password", "/reset-password", "/auth/callback"];
