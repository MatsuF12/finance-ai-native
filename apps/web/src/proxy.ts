import { NextResponse, type NextRequest } from "next/server";
import { resolveGuardRedirect, withReturnPath } from "@/domains/auth";
import { refreshRequestSession } from "@/infra/supabase-server";

export async function proxy(request: NextRequest) {
  const { authenticated, cookiesToSet } = await refreshRequestSession(request);
  const { pathname, search, searchParams } = request.nextUrl;
  const target = resolveGuardRedirect(pathname, authenticated, searchParams.get("motivo"));
  const response = target
    ? NextResponse.redirect(new URL(withReturnPath(target, `${pathname}${search}`), request.url))
    : NextResponse.next({ request });
  for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
