export const DEV_API_URL = "http://localhost:3001";

const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

export function isLoopbackUrl(value: string): boolean {
  try {
    return LOOPBACK_HOSTS.has(new URL(value).hostname);
  } catch {
    return false;
  }
}

export function resolveApiUrl(raw: string | undefined, nodeEnv: string | undefined): string {
  const production = nodeEnv === "production";
  if (!raw) {
    if (production) throw new Error("NEXT_PUBLIC_API_URL é obrigatória em produção. Veja .env.example.");
    return DEV_API_URL;
  }
  return requireExactOrigin("NEXT_PUBLIC_API_URL", raw, production);
}

export function resolvePublicOrigin(name: string, raw: string | undefined, nodeEnv: string | undefined): string {
  if (!raw) throw new Error(`${name} é obrigatória. Veja .env.example.`);
  return requireExactOrigin(name, raw, nodeEnv === "production");
}

export function resolveMockAuth(flag: string | undefined, nodeEnv: string | undefined, apiUrl: string): boolean {
  if (flag !== "1") return false;
  if (nodeEnv !== "development") {
    throw new Error("NEXT_PUBLIC_MOCK_AUTH=1 só vale com NODE_ENV=development (script dev:mock).");
  }
  if (!isLoopbackUrl(apiUrl)) {
    throw new Error(
      "NEXT_PUBLIC_MOCK_AUTH=1 exige NEXT_PUBLIC_API_URL em loopback: o token simulado não vai para API real.",
    );
  }
  return true;
}

export function assertPublicAnonKey(key: string): string {
  if (jwtRole(key) === "service_role") {
    throw new Error("NEXT_PUBLIC_SUPABASE_ANON_KEY é uma chave service_role. Use a chave anon no navegador.");
  }
  return key;
}

function requireExactOrigin(name: string, value: string, production: boolean): string {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`${name} precisa ser uma URL absoluta, por exemplo https://api.exemplo.com.`);
  }
  if (url.origin !== value) {
    throw new Error(`${name} deve ser só a origem, sem caminho nem barra final: ${value}`);
  }
  const loopback = LOOPBACK_HOSTS.has(url.hostname);
  if (production && (url.protocol !== "https:" || loopback)) {
    throw new Error(`${name} precisa ser https e fora de loopback em produção.`);
  }
  if (!production && url.protocol !== "https:" && !loopback) {
    throw new Error(`${name} só aceita http em loopback fora de produção.`);
  }
  return value;
}

function jwtRole(key: string): string | null {
  const payload = key.split(".")[1];
  if (payload === undefined) return null;
  try {
    const claims = JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/"))) as { role?: unknown };
    return typeof claims.role === "string" ? claims.role : null;
  } catch {
    return null;
  }
}
