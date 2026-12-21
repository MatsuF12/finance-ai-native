import { MOCK_AUTH_ENABLED, MOCK_SUPABASE_ANON_KEY, MOCK_SUPABASE_URL } from "@/shared/config/mock-auth.config";
import { assertPublicAnonKey, resolvePublicOrigin } from "@/shared/config/web-env.config";

export const SUPABASE_URL = MOCK_AUTH_ENABLED
  ? MOCK_SUPABASE_URL
  : resolvePublicOrigin("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NODE_ENV);
export const SUPABASE_ANON_KEY = MOCK_AUTH_ENABLED
  ? MOCK_SUPABASE_ANON_KEY
  : assertPublicAnonKey(requireSetting("NEXT_PUBLIC_SUPABASE_ANON_KEY", process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY));

function requireSetting(name: string, value: string | undefined): string {
  if (!value) throw new Error(`${name} é obrigatória. Veja .env.example.`);
  return value;
}
