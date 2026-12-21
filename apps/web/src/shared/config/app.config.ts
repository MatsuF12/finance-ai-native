import { resolveApiUrl } from "@/shared/config/web-env.config";

export const APP_URL = "https://financial.matsuf.dev";

export const API_URL = resolveApiUrl(process.env.NEXT_PUBLIC_API_URL, process.env.NODE_ENV);

export const SESSION_EXPIRED_REASON = "sessao-expirada";
export const SESSION_EXPIRED_PATH = `/login?motivo=${SESSION_EXPIRED_REASON}`;

const configuredUrl = process.env.NEXT_PUBLIC_APP_URL;
if (configuredUrl && configuredUrl !== APP_URL) {
  throw new Error(`NEXT_PUBLIC_APP_URL must be ${APP_URL}: the canonical host is fixed.`);
}
