import type { AppType } from "@finance/api";
import { hc } from "hono/client";

export function createApiClient(baseUrl: string) {
  return hc<AppType>(baseUrl);
}
