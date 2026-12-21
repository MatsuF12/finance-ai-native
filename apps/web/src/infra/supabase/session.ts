import { clearMockSession, MOCK_AUTH_ENABLED } from "@/shared/config/mock-auth.config";
import { createSupabaseBrowserClient } from "@/infra/supabase/browser";

export async function refreshBrowserAccessToken(): Promise<string | null> {
  if (MOCK_AUTH_ENABLED) return null;
  try {
    const { data } = await createSupabaseBrowserClient().auth.getSession();
    return data.session?.access_token ?? null;
  } catch {
    return null;
  }
}

export async function endBrowserSession(): Promise<void> {
  if (MOCK_AUTH_ENABLED) {
    clearMockSession();
    return;
  }
  try {
    await createSupabaseBrowserClient().auth.signOut({ scope: "local" });
  } catch {}
}
