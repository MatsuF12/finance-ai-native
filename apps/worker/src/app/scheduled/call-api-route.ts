import type { Env } from "@/shared";

export interface CronReport {
  processed: number;
  failed: number;
}

export async function callApiRoute(
  env: Env,
  job: string,
  path: string,
  fetchImpl: typeof fetch = fetch,
): Promise<CronReport | null> {
  const url = apiUrl(env, job, path);
  if (!env.CRON_SECRET) throw notConfigured(job, "CRON_SECRET is required");
  const response = await fetchImpl(url, {
    method: "POST",
    headers: { "x-cron-secret": env.CRON_SECRET },
    signal: AbortSignal.timeout(CRON_TIMEOUT_MS),
  });
  const report = await readReport(response);
  if (!response.ok) throw new Error(`${job} failed with status ${response.status}${describe(report)}`);
  return report;
}

async function readReport(response: Response): Promise<CronReport | null> {
  const body: unknown = await response.json().catch(() => null);
  if (typeof body !== "object" || body === null) return null;
  if (!("processed" in body) || !("failed" in body)) return null;
  if (typeof body.processed !== "number" || typeof body.failed !== "number") return null;
  return { processed: body.processed, failed: body.failed };
}

function describe(report: CronReport | null): string {
  if (report === null) return "";
  return ` (processed ${report.processed}, failed ${report.failed})`;
}

function apiUrl(env: Env, job: string, path: string): string {
  if (!env.API_BASE_URL) throw notConfigured(job, "API_BASE_URL is required");
  const url = parseUrl(`${env.API_BASE_URL.replace(/\/+$/, "")}${path}`);
  if (url === undefined || !isAllowedProtocol(url, env.ENVIRONMENT)) {
    throw notConfigured(job, "API_BASE_URL must be HTTPS (plain HTTP is allowed only for localhost in development)");
  }
  return url.toString();
}

function isAllowedProtocol(url: URL, environment: Env["ENVIRONMENT"]): boolean {
  if (url.protocol === "https:") return true;
  return environment === "development" && url.protocol === "http:" && LOOPBACK_HOSTS.has(url.hostname);
}

function parseUrl(value: string): URL | undefined {
  try {
    return new URL(value);
  } catch {
    return undefined;
  }
}

function notConfigured(job: string, detail: string): Error {
  return new Error(`${job} is not configured: ${detail}`);
}

const CRON_TIMEOUT_MS = 10_000;
const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1"]);
