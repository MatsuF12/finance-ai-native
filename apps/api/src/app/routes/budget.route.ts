import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import {
  budgetPeriodBodySchema,
  categoryBudgetBodySchema,
  categoryBudgetParamSchema,
  createBudgetCategoryBodySchema,
  transactionListQuerySchema,
} from "@/domains/finance";
import type { Container } from "@/app/container";
import { createRequireAuth, type AuthEnv } from "@/app/middleware/auth.middleware";
import { requireCronSecret } from "@/app/middleware/cron-secret.middleware";
import {
  presentCategoryBudget,
  presentCategoryPosition,
  presentPeriod,
  presentReserveMovement,
} from "@/app/presenters/finance.presenter";
import { formatCentsToDecimal } from "@/domains/finance";

export function createBudgetRoute(container: Container) {
  return new Hono<AuthEnv>()
    .post(
      "/close",
      requireCronSecret("budget.close", { secret: container.cronSecret, failures: container.cronFailures }),
      async (c) => {
        const result = await container.perf.measure("budget", () => container.budgetClose.closeAll());
        if (!result.ok) return c.json({ error: result.error }, 503);
        return c.json(result.value, result.value.failed > 0 ? 500 : 200);
      },
    )
    .use(createRequireAuth({ jwtKeys: container.jwtKeys, jwtIssuer: container.jwtIssuer, users: container.users }))
    .get("/", async (c) => {
      const budget = await container.perf.measure("budget", () => container.budgets.get(c.get("userId")));
      return c.json({
        period: presentPeriod(budget),
        categories: budget.categories.map(presentCategoryBudget),
      });
    })
    .get("/reserve/movements", async (c) => {
      const userId = c.get("userId");
      const [budget, movements] = await container.perf.measure("budget", () =>
        Promise.all([container.budgets.get(userId), container.budgets.reserveMovements(userId)]),
      );
      return c.json({
        reserve_balance: formatCentsToDecimal(budget.reserveBalanceCents),
        movements: movements.map(presentReserveMovement),
      });
    })
    .get("/overview", zValidator("query", transactionListQuerySchema), async (c) => {
      const { competence_month } = c.req.valid("query");
      const userId = c.get("userId");
      const [overview, categoryNames] = await container.perf.measure("budget", () =>
        Promise.all([
          container.dashboard.budgetOverview(userId, competence_month),
          container.budgets.listCategoryNames(userId),
        ]),
      );
      return c.json({
        budget: {
          period: presentPeriod(overview.budget),
          categories: overview.budget.categories.map(presentCategoryBudget),
        },
        category_names: categoryNames,
        categories: overview.categories.map(presentCategoryPosition),
        reserve: {
          reserve_balance: formatCentsToDecimal(overview.budget.reserveBalanceCents),
          movements: overview.reserveMovements.map(presentReserveMovement),
        },
      });
    })
    .put("/period", zValidator("json", budgetPeriodBodySchema), async (c) => {
      const settings = await container.perf.measure("budget", () =>
        container.budgets.setPeriod(c.get("userId"), c.req.valid("json")),
      );
      return c.json(presentPeriod(settings));
    })
    .get("/categories", async (c) => {
      const names = await container.perf.measure("budget", () => container.budgets.listCategoryNames(c.get("userId")));
      return c.json(names.map((name) => ({ name })));
    })
    .post("/categories", zValidator("json", createBudgetCategoryBodySchema), async (c) => {
      const body = c.req.valid("json");
      const created = await container.perf.measure("budget", () =>
        container.budgets.createCategory(c.get("userId"), body),
      );
      if (!created) return c.json({ error: "duplicate_category" }, 409);
      return c.json({ name: body.name }, 201);
    })
    .put(
      "/categories/:category",
      zValidator("param", categoryBudgetParamSchema),
      zValidator("json", categoryBudgetBodySchema),
      async (c) => {
        const categoryBudget = await container.perf.measure("budget", () =>
          container.budgets.setCategory(c.get("userId"), c.req.valid("param").category, c.req.valid("json")),
        );
        if (categoryBudget === null) return c.json({ error: "unknown_category" }, 400);
        return c.json(presentCategoryBudget(categoryBudget));
      },
    );
}
