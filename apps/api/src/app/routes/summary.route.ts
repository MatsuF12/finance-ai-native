import { Hono } from "hono";
import type { Container } from "@/app/container";
import { createRequireAuth, type AuthEnv } from "@/app/middleware/auth.middleware";
import { hasValidCronSecret } from "@/app/middleware/cron-secret.middleware";
import { presentSummary } from "@/app/presenters/finance.presenter";

export function createSummaryRoute(container: Container) {
  return (
    new Hono<AuthEnv>()
      // Worker route. It sits before the JWT middleware below, because the cron has no user.
      // shortcut: no rate limit in-process, add network restriction or edge limit before deploy
      .post("/generate", async (c) => {
        if (!(await hasValidCronSecret(c.req.raw, container.cronSecret))) {
          return c.json({ error: "unauthorized" }, 401);
        }
        const result = await container.summaries.generateAll();
        if (!result.ok) return c.json({ error: result.error }, 503);
        return c.json(result.value);
      })
      .use(createRequireAuth({ jwtSecret: container.jwtSecret, users: container.users }))
      // In-app list only (FS-22). The user sees their own rows, never another user's.
      .get("/", async (c) => {
        const summaries = await container.summaries.list(c.get("userId"));
        return c.json(summaries.map(presentSummary));
      })
  );
}
