import type { Session, User } from "@supabase/supabase-js";
import { API_URL } from "@/shared/config/app.config";
import { resolveMockAuth } from "@/shared/config/web-env.config";

export const MOCK_AUTH_ENABLED = resolveMockAuth(process.env.NEXT_PUBLIC_MOCK_AUTH, process.env.NODE_ENV, API_URL);

export const MOCK_SESSION_COOKIE = "mock-session";
export const MOCK_ACCESS_TOKEN = "mock-token";
export const MOCK_GOOGLE_EMAIL = "google.mock@local.dev";
export const MOCK_SUPABASE_URL = "http://localhost:54321";
export const MOCK_SUPABASE_ANON_KEY = "mock-anon-key";

export function setMockSession(email: string): void {
  document.cookie = `${MOCK_SESSION_COOKIE}=${encodeURIComponent(email)}; path=/; SameSite=Lax`;
}

export function clearMockSession(): void {
  document.cookie = `${MOCK_SESSION_COOKIE}=; path=/; max-age=0; SameSite=Lax`;
}

export function readMockEmail(raw: string | undefined): string | null {
  if (!raw) return null;
  try {
    return decodeURIComponent(raw);
  } catch {
    return null;
  }
}

export function createMockSession(email: string): Session {
  const user: User = {
    id: "mock-user",
    aud: "authenticated",
    email,
    app_metadata: {},
    user_metadata: {},
    created_at: new Date(0).toISOString(),
  };
  return {
    access_token: MOCK_ACCESS_TOKEN,
    refresh_token: "mock-refresh-token",
    expires_in: 3600,
    token_type: "bearer",
    user,
  };
}
