import type { Env } from "@/shared";
import { callApiRoute } from "@/app/scheduled/call-api-route";

export function closeBudgets(env: Env, fetchImpl: typeof fetch = fetch): Promise<void> {
  return callApiRoute(env, "budget close", "/budget/close", fetchImpl);
}
