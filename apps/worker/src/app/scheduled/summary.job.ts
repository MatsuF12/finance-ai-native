import type { Env } from "@/shared";
import { callApiRoute } from "@/app/scheduled/call-api-route";

// In-app only (FS-22): the API stores the summary, and the worker sends nothing else.
export function generateSummaries(env: Env, fetchImpl: typeof fetch = fetch): Promise<void> {
  return callApiRoute(env, "summary generation", "/summaries/generate", fetchImpl);
}
