import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { commitmentsQuerySchema, formatCentsToDecimal } from "@/domains/finance";
import type { Container } from "@/app/container";
import { createRequireAuth, type AuthEnv } from "@/app/middleware/auth.middleware";
import { presentInstallment } from "@/app/presenters/finance.presenter";

export function createCommitmentsRoute(container: Container) {
  return new Hono<AuthEnv>()
    .use(createRequireAuth({ jwtKeys: container.jwtKeys, jwtIssuer: container.jwtIssuer, users: container.users }))
    .get("/", zValidator("query", commitmentsQuerySchema), async (c) => {
      const { competence_month, horizon } = c.req.valid("query");
      const userId = c.get("userId");
      const budget = await container.budgets.get(userId);
      const items = await container.installments.listCommitments(userId, competence_month, horizon, budget.startDay);
      const totalCents = items.reduce((total, item) => total + item.amountCents, 0);
      return c.json({
        competence_month,
        horizon,
        total: formatCentsToDecimal(totalCents),
        items: items.map(presentInstallment),
      });
    });
}
