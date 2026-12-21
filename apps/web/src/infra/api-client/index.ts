import type { AppType } from "@finance/api";
import { hc } from "hono/client";
import { SESSION_EXPIRED_PATH } from "@/shared/config/app.config";
import { MOCK_ACCESS_TOKEN, MOCK_AUTH_ENABLED } from "@/shared/config/mock-auth.config";
import { endBrowserSession, refreshBrowserAccessToken } from "@/infra/supabase";
import {
  createRepeatTracker,
  newRequestId,
  normalizeRoute,
  type RepeatTracker,
  withRequestId,
} from "@/infra/api-client/request-trace.util";
import { trackTotalTiming } from "@/infra/api-client/request-timing.adapter";

export function createApiClient(baseUrl: string) {
  return hc<AppType>(baseUrl, { fetch: authorizedFetch });
}

export interface BankOption {
  id: string;
  name: string;
}

export async function fetchBanks(client: ReturnType<typeof createApiClient>, token: string | null): Promise<BankOption[]> {
  if (token === null) throw new Error("unauthenticated");
  const response = await client.banks.$get({}, { headers: { Authorization: `Bearer ${token}` } });
  if (!response.ok) throw new Error("banks-unavailable");
  return (await response.json()) as BankOption[];
}

async function authorizedFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  if (MOCK_AUTH_ENABLED) return mockApiUnavailable();
  const sent = withoutSimulatedToken(init);
  const response = await sendRequest(input, sent, 1);
  if (response.status !== 401) return response;

  const fresh = await refreshBrowserAccessToken();
  if (fresh !== null && fresh !== bearerOf(sent)) {
    const retried = await sendRequest(input, withBearer(sent, fresh), 2);
    if (retried.status !== 401) return retried;
    await endAndLeave();
    return retried;
  }
  await endAndLeave();
  return response;
}

async function endAndLeave(): Promise<void> {
  await endBrowserSession();
  if (typeof window !== "undefined") window.location.assign(sessionExpiredTarget(window.location));
}

function sessionExpiredTarget({ pathname, search }: Location): string {
  const here = `${pathname}${search}`;
  if (!pathname || pathname === "/" || PUBLIC_PATH.test(here)) return SESSION_EXPIRED_PATH;
  return `${SESSION_EXPIRED_PATH}&next=${encodeURIComponent(here)}`;
}

const PUBLIC_PATH = /^\/(login|auth\/|forgot-password|reset-password)/;

function mockApiUnavailable(): Response {
  return Response.json({ error: "mock_api_unavailable", message: "dev:mock não chama a API." }, { status: 503 });
}

function withoutSimulatedToken(init: RequestInit | undefined): RequestInit | undefined {
  if (bearerOf(init) !== MOCK_ACCESS_TOKEN) return init;
  const headers = new Headers(init?.headers);
  headers.delete("Authorization");
  return { ...init, headers };
}

function bearerOf(init: RequestInit | undefined): string | null {
  const value = new Headers(init?.headers).get("Authorization");
  return value?.startsWith("Bearer ") ? value.slice("Bearer ".length) : null;
}

function withBearer(init: RequestInit | undefined, token: string): RequestInit {
  const headers = new Headers(init?.headers);
  headers.set("Authorization", `Bearer ${token}`);
  return { ...init, headers };
}

async function sendRequest(input: RequestInfo | URL, init: RequestInit | undefined, attempt: 1 | 2): Promise<Response> {
  if (!isRequestTraceActive()) return fetch(input, init);

  const requestId = newRequestId();
  const method = methodOf(input, init);
  const url = urlOf(input);
  const repeatCount =
    method === "GET" && attempt === 1 ? repeatTracker().record(`${method} ${url}`, performance.now()) : null;
  const route = normalizeRoute(url);
  const cancelTotal = trackTotalTiming(requestId, (totalMs) => {
    console.info(TOTAL_LABEL, { requestId, method, route, totalMs });
  });
  const started = performance.now();
  let status: number | "failed" = "failed";
  try {
    const response = await fetch(input, withRequestId(input, init, requestId));
    status = response.status;
    return response;
  } finally {
    if (status === "failed") cancelTotal();
    console.info(TRACE_LABEL, {
      requestId,
      method,
      route,
      status,
      headersMs: Math.round(performance.now() - started),
      attempt,
      repeatCount,
    });
  }
}

function isRequestTraceActive(): boolean {
  return (
    typeof window !== "undefined" && process.env.NEXT_PUBLIC_PERF_LOGS === "1" && process.env.NODE_ENV !== "production"
  );
}

function methodOf(input: RequestInfo | URL, init: RequestInit | undefined): string {
  if (init?.method) return init.method.toUpperCase();
  return input instanceof Request ? input.method.toUpperCase() : "GET";
}

function urlOf(input: RequestInfo | URL): string {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.href;
  return input.url;
}

let sharedRepeatTracker: RepeatTracker | undefined;

function repeatTracker(): RepeatTracker {
  sharedRepeatTracker ??= createRepeatTracker();
  return sharedRepeatTracker;
}

const TRACE_LABEL = "[api-perf]";
const TOTAL_LABEL = "[api-perf:total]";
