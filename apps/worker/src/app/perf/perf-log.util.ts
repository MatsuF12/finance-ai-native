import { z } from "zod";
import type { OllamaCallPerf } from "@/infra";
import type { Env } from "@/shared";

export interface PerfContext {
  requestId: string;
  ollama?: OllamaCallPerf;
}

export interface PerfEntry {
  request_id: string;
  method: string;
  route: string;
  status: number;
  duration_ms: number;
  error?: SafeErrorCode;
  ollama?: OllamaCallPerf;
}

export type SafeErrorCode = (typeof SAFE_ERROR_CODES)[number];

export const REQUEST_ID_HEADER = "x-request-id";

export function isPerfLogEnabled(env: Env): boolean {
  return env.ENVIRONMENT === "development" && env.PERF_LOGS === "1";
}

export function resolveRequestId(incoming: string | null): string {
  return incoming !== null && UUID_V4.test(incoming) ? incoming : crypto.randomUUID();
}

export function normalizeRoute(pathname: string): string {
  return KNOWN_ROUTES.has(pathname) ? pathname : "unmatched";
}

export function normalizeMethod(method: string): string {
  return KNOWN_METHODS.has(method) ? method : "OTHER";
}

export async function responseErrorCode(response: Response): Promise<SafeErrorCode | undefined> {
  if (response.status < 400) return undefined;
  const body: unknown = await response
    .clone()
    .json()
    .catch(() => undefined);
  const parsed = errorBodySchema.safeParse(body);
  return parsed.success ? parsed.data.error : undefined;
}

export function logPerf(entry: PerfEntry): void {
  console.log(JSON.stringify({ message: "perf request", ...entry }));
}

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const KNOWN_ROUTES = new Set(["/health", "/infer", "/infer/stream"]);
const KNOWN_METHODS = new Set(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"]);
const SAFE_ERROR_CODES = ["unauthorized", "invalid_body", "quota_exhausted", "unavailable", "internal_error"] as const;
const errorBodySchema = z.object({ error: z.enum(SAFE_ERROR_CODES) });
