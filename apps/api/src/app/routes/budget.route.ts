import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { budgetPeriodBodySchema, categoryBudgetBodySchema, categoryBudgetParamSchema } from "@/domains/finance";
import type { Container } from "@/app/container";
import { createRequireAuth, type AuthEnv } from "@/app/middleware/auth.middleware";
import { hasValidCronSecret } from "@/app/middleware/cron-secret.middleware";
import { presentCategoryBudget, presentPeriod } from "@/app/presenters/finance.presenter";

export function createBudgetRoute(container: Container) {
  return (
    new Hono<AuthEnv>()
      // Worker route. It sits before the JWT middleware below, because the cron has no user.
      // shortcut: no rate limit in-process, add network restriction or edge limit before deploy
      .post("/close", async (c) => {
        if (!(await hasValidCronSecret(c.req.raw, container.cronSecret))) {
          return c.json({ error: "unauthorized" }, 401);
        }
        const result = await container.budgetClose.closeAll();
        if (!result.ok) return c.json({ error: result.error }, 503);
        return c.json(result.value);
      })
      .use(createRequireAuth({ jwtSecret: container.jwtSecret, users: container.users }))
      .get("/", async (c) => {
        const budget = await container.budgets.get(c.get("userId"));
        return c.json({
          period: presentPeriod(budget),
          categories: budget.categories.map(presentCategoryBudget),
        });
      })
      .put("/period", zValidator("json", budgetPeriodBodySchema), async (c) => {
        const settings = await container.budgets.setPeriod(c.get("userId"), c.req.valid("json"));
        return c.json(presentPeriod(settings));
      })
      .put(
        "/categories/:category",
        zValidator("param", categoryBudgetParamSchema),
        zValidator("json", categoryBudgetBodySchema),
        async (c) => {
          const categoryBudget = await container.budgets.setCategory(
            c.get("userId"),
            c.req.valid("param").category,
            c.req.valid("json"),
          );
          return c.json(presentCategoryBudget(categoryBudget));
        },
      )
  );
}
