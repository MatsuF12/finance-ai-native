import { createServerClient } from "@supabase/ssr";
import type { Session } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "@/shared/config/supabase.config";
import {
  createMockSession,
  MOCK_AUTH_ENABLED,
  MOCK_SESSION_COOKIE,
  readMockEmail,
} from "@/shared/config/mock-auth.config";

export async function createSupabaseServerClient() {
  const cookieStore = await cookies();
  return createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) cookieStore.set(name, value, options);
        } catch {}
      },
    },
  });
}

export async function getServerSession(): Promise<Session | null> {
  if (MOCK_AUTH_ENABLED) {
    const email = readMockEmail((await cookies()).get(MOCK_SESSION_COOKIE)?.value);
    return email === null ? null : createMockSession(email);
  }
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getSession();
  return data.session;
}
