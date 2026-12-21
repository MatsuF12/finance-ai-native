import { createServerClient, type CookieOptions } from "@supabase/ssr";
import type { NextRequest } from "next/server";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "@/shared/config/supabase.config";
import { MOCK_AUTH_ENABLED, MOCK_SESSION_COOKIE, readMockEmail } from "@/shared/config/mock-auth.config";

export interface CookieToSet {
  name: string;
  value: string;
  options: CookieOptions;
}

export interface RefreshedRequestSession {
  authenticated: boolean;
  cookiesToSet: CookieToSet[];
}

export async function refreshRequestSession(request: NextRequest): Promise<RefreshedRequestSession> {
  if (MOCK_AUTH_ENABLED) {
    return { authenticated: readMockEmail(request.cookies.get(MOCK_SESSION_COOKIE)?.value) !== null, cookiesToSet: [] };
  }
  const cookiesToSet: CookieToSet[] = [];
  const supabase = createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(next) {
        for (const { name, value, options } of next) {
          request.cookies.set(name, value);
          cookiesToSet.push({ name, value, options });
        }
      },
    },
  });
  const { data } = await supabase.auth.getUser();
  return { authenticated: data.user !== null, cookiesToSet };
}
