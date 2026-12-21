import type { Env } from "@/shared";
import { callApiRoute, type CronReport } from "@/app/scheduled/call-api-route";

export function closeBudgets(env: Env, fetchImpl: typeof fetch = fetch): Promise<CronReport | null> {
  return callApiRoute(env, "budget close", "/budget/close", fetchImpl);
}
