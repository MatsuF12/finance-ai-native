import type { MiddlewareHandler } from "hono";
import type { AuthEnv } from "@/app/middleware/auth.middleware";
import type { FailureLimiter } from "@/infra/rate-limit";

export function requireUserRateLimit(limiter: FailureLimiter, scope: string): MiddlewareHandler<AuthEnv> {
  return async (c, next) => {
    const key = `user:${c.get("userId")}:${scope}`;
    if (await limiter.isBlocked(key)) return c.json({ error: "rate-limited", message: RATE_LIMIT_MESSAGE }, 429);
    await limiter.recordFailure(key);
    return next();
  };
}

const RATE_LIMIT_MESSAGE = "Muitas requisições em pouco tempo. Aguarde e tente de novo.";
