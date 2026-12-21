import { Hono } from "hono";
import type { Container } from "@/app/container";
import { createRequireAuth, type AuthEnv } from "@/app/middleware/auth.middleware";
import { requireCronSecret } from "@/app/middleware/cron-secret.middleware";
import { presentSummary } from "@/app/presenters/finance.presenter";

export function createSummaryRoute(container: Container) {
  return new Hono<AuthEnv>()
    .post(
      "/generate",
      requireCronSecret("summaries.generate", { secret: container.cronSecret, failures: container.cronFailures }),
      async (c) => {
        const result = await container.summaries.generateAll();
        if (!result.ok) return c.json({ error: result.error }, 503);
        return c.json(result.value, result.value.failed > 0 ? 500 : 200);
      },
    )
    .use(createRequireAuth({ jwtKeys: container.jwtKeys, jwtIssuer: container.jwtIssuer, users: container.users }))
    .get("/", async (c) => {
      const summaries = await container.summaries.list(c.get("userId"));
      return c.json(summaries.map(presentSummary));
    });
}
