export interface HeaderRule {
  source: string;
  headers: { key: string; value: string }[];
}

export interface SecurityHeaderOptions {
  apiUrl: string;
  supabaseUrl: string | undefined;
  production: boolean;
}

export interface ContentSecurityPolicyOptions extends SecurityHeaderOptions {
  nonce: string;
}

export const NO_STORE_SOURCE = "/:path((?!_next/static|_next/image|favicon\\.ico).*)";

export function buildSecurityHeaderRules({ production }: Pick<SecurityHeaderOptions, "production">): HeaderRule[] {
  const security = [
    { key: "X-Frame-Options", value: "DENY" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: "camera=(), geolocation=(), microphone=(), payment=()" },
    { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  ];
  if (production) security.push({ key: "Strict-Transport-Security", value: "max-age=31536000" });
  return [
    { source: "/:path*", headers: security },
    { source: NO_STORE_SOURCE, headers: [{ key: "Cache-Control", value: "no-store" }] },
  ];
}

export function buildContentSecurityPolicy({
  apiUrl,
  supabaseUrl,
  production,
  nonce,
}: ContentSecurityPolicyOptions): string {
  const connect = ["'self'", ...[apiUrl, supabaseUrl].filter((value): value is string => Boolean(value)).map(originOf)];
  const scripts = ["'self'", `'nonce-${nonce}'`, ...(production ? [] : ["'unsafe-eval'"])];
  return [
    "default-src 'self'",
    `script-src ${scripts.join(" ")}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    `connect-src ${[...new Set(connect)].join(" ")}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

function originOf(value: string): string {
  return new URL(value).origin;
}
