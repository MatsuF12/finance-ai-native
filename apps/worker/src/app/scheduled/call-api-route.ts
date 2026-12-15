import type { Env } from "@/shared";

// Calls one API cron route with the cron secret (ADR-046). Every cron route is idempotent, so a retry is safe.
export async function callApiRoute(
  env: Env,
  job: string,
  path: string,
  fetchImpl: typeof fetch = fetch,
): Promise<void> {
  if (!env.API_BASE_URL || !env.CRON_SECRET) {
    throw new Error(`${job} is not configured: API_BASE_URL and CRON_SECRET are required`);
  }
  const response = await fetchImpl(`${env.API_BASE_URL}${path}`, {
    method: "POST",
    headers: { "x-cron-secret": env.CRON_SECRET },
  });
  if (!response.ok) throw new Error(`${job} failed with status ${response.status}`);
}
