import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { transactionListQuerySchema } from "@/domains/finance";
import type { Container } from "@/app/container";
import { createRequireAuth, type AuthEnv } from "@/app/middleware/auth.middleware";
import { presentDashboard } from "@/app/presenters/finance.presenter";

export function createDashboardRoute(container: Container) {
  return new Hono<AuthEnv>()
    .use(createRequireAuth({ jwtKeys: container.jwtKeys, jwtIssuer: container.jwtIssuer, users: container.users }))
    .get("/", zValidator("query", transactionListQuerySchema), async (c) => {
      const { competence_month } = c.req.valid("query");
      const dashboard = await container.perf.measure("dashboard", () =>
        container.dashboard.build(c.get("userId"), competence_month),
      );
      return c.json(presentDashboard(dashboard));
    });
}
