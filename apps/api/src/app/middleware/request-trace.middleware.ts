import { randomUUID } from "node:crypto";
import type { Context, MiddlewareHandler } from "hono";
import { matchedRoutes } from "hono/route";
import type { Perf } from "@/shared/types";

export const REQUEST_ID_HEADER = "X-Request-ID";

export function createRequestTrace(perf: Perf, webOrigin: string | undefined): MiddlewareHandler {
  return (c, next) => {
    if (!perf.enabled) return next();
    const requestId = resolveRequestId(c.req.header(REQUEST_ID_HEADER));
    c.header(REQUEST_ID_HEADER, requestId);
    c.header("Server-Timing", `rid;desc="${requestId}"`, { append: true });
    if (webOrigin !== undefined) c.header("Timing-Allow-Origin", webOrigin);
    const startedAt = performance.now();
    return perf.withRequest(requestId, async () => {
      try {
        await next();
      } finally {
        perf.logRequest({
          method: knownMethod(c.req.method),
          route: routeTemplate(c),
          status: c.res.status,
          ms: performance.now() - startedAt,
        });
      }
    });
  };
}

function resolveRequestId(header: string | undefined): string {
  return header !== undefined && UUID_V4.test(header) ? header : randomUUID();
}

function routeTemplate(c: Context): string {
  const route = matchedRoutes(c).findLast((candidate) => candidate.method === c.req.method);
  return route?.path ?? UNMATCHED_ROUTE;
}

function knownMethod(method: string): string {
  return KNOWN_METHODS.has(method) ? method : "OTHER";
}

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const UNMATCHED_ROUTE = "unmatched";
const KNOWN_METHODS = new Set(["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]);
