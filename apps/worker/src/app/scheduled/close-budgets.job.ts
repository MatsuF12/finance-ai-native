import type { Env } from "@/shared";

// Calls the API's budget close with the shared secret. The close is idempotent, so a retry is safe.
export async function closeBudgets(env: Env, fetchImpl: typeof fetch = fetch): Promise<void> {
  if (!env.API_BASE_URL || !env.WORKER_SHARED_SECRET) {
    throw new Error("budget close is not configured: API_BASE_URL and WORKER_SHARED_SECRET are required");
  }
  const response = await fetchImpl(`${env.API_BASE_URL}/budget/close`, {
    method: "POST",
    headers: { "x-worker-secret": env.WORKER_SHARED_SECRET },
  });
  if (!response.ok) throw new Error(`budget close failed with status ${response.status}`);
}
