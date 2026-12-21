import { NextResponse, type NextRequest } from "next/server";
import { resolveGuardRedirect, withReturnPath } from "@/domains/auth";
import { refreshRequestSession } from "@/infra/supabase-server";
import { buildContentSecurityPolicy } from "@/shared/config/security-headers.config";
import { resolveApiUrl } from "@/shared/config/web-env.config";

export async function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = buildContentSecurityPolicy({
    apiUrl: resolveApiUrl(process.env.NEXT_PUBLIC_API_URL, process.env.NODE_ENV),
    supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
    production: process.env.NODE_ENV === "production",
    nonce,
  });
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("Content-Security-Policy", csp);
  const { authenticated, cookiesToSet } = await refreshRequestSession(request);
  const { pathname, search, searchParams } = request.nextUrl;
  const target = resolveGuardRedirect(pathname, authenticated, searchParams.get("motivo"));
  const response = target
    ? NextResponse.redirect(new URL(withReturnPath(target, `${pathname}${search}`), request.url))
    : NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);
  for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
