import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import {
  createTransactionBodySchema,
  formatCentsToDecimal,
  transactionIdParamSchema,
  transactionListQuerySchema,
} from "@/domains/finance";
import type { Container } from "@/app/container";
import { createRequireAuth, type AuthEnv } from "@/app/middleware/auth.middleware";
import { presentTransaction } from "@/app/presenters/finance.presenter";

export function createTransactionsRoute(container: Container) {
  return new Hono<AuthEnv>()
    .use(createRequireAuth({ jwtKeys: container.jwtKeys, jwtIssuer: container.jwtIssuer, users: container.users }))
    .post("/", zValidator("json", createTransactionBodySchema), async (c) => {
      const result = await container.transactions.createTransaction(c.get("userId"), c.req.valid("json"));
      if (!result.ok) return c.json({ error: result.error }, statusOf(result.error));
      return c.json(presentTransaction(result.value), 201);
    })
    .get("/", zValidator("query", transactionListQuerySchema), async (c) => {
      const { competence_month } = c.req.valid("query");
      const month = await container.transactions.listByCompetenceMonth(c.get("userId"), competence_month);
      return c.json({
        competence_month,
        total: formatCentsToDecimal(month.totalCents),
        transactions: month.transactions.map(presentTransaction),
      });
    })
    .get("/:id", zValidator("param", transactionIdParamSchema), async (c) => {
      const result = await container.transactions.getById(c.get("userId"), c.req.valid("param").id);
      if (!result.ok) return c.json({ error: result.error }, 404);
      return c.json(presentTransaction(result.value));
    });
}

function statusOf(error: string): 404 | 409 | 422 {
  if (error === "statement-period-mismatch") return 422;
  if (error === "installment-already-paid") return 409;
  return 404;
}
