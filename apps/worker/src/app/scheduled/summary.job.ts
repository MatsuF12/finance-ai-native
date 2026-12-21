import type { Env } from "@/shared";
import { callApiRoute, type CronReport } from "@/app/scheduled/call-api-route";

export function generateSummaries(env: Env, fetchImpl: typeof fetch = fetch): Promise<CronReport | null> {
  return callApiRoute(env, "summary generation", "/summaries/generate", fetchImpl);
}
