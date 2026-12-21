import { NextResponse, type NextRequest } from "next/server";
import { resolveNextPath } from "@/domains/auth";
import { createSupabaseServerClient } from "@/infra/supabase-server";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const next = resolveNextPath(searchParams.get("next"));
  const code = searchParams.get("code");
  if (code) {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const destination = new URL(next, origin);
      return NextResponse.redirect(destination.origin === origin ? destination : new URL("/", origin));
    }
  }
  const failure = next === "/reset-password" ? "/forgot-password?erro=link-expirado" : "/login?erro=acesso";
  return NextResponse.redirect(new URL(failure, origin));
}
