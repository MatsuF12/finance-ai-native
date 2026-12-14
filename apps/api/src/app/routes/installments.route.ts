import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { installmentPlanBodySchema } from "@/domains/finance";
import type { Container } from "@/app/container";
import { createRequireAuth, type AuthEnv } from "@/app/middleware/auth.middleware";
import { presentInstallment } from "@/app/presenters/finance.presenter";

export function createInstallmentsRoute(container: Container) {
  return new Hono<AuthEnv>()
    .use(createRequireAuth({ jwtSecret: container.jwtSecret, users: container.users }))
    .post("/", zValidator("json", installmentPlanBodySchema), async (c) => {
      const result = await container.installments.createPlan(c.get("userId"), c.req.valid("json"));
      if (!result.ok) return c.json({ error: result.error }, 404);
      return c.json(result.value.map(presentInstallment), 201);
    });
}
