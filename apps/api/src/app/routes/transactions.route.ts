import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import {
  createCorrectionBodySchema,
  formatCentsToDecimal,
  transactionIdParamSchema,
  transactionListQuerySchema,
  type Transaction,
} from "@/domains/finance";
import type { Container } from "@/app/container";
import { createRequireAuth, type AuthEnv } from "@/app/middleware/auth.middleware";

export function createTransactionsRoute(container: Container) {
  return new Hono<AuthEnv>()
    .use(createRequireAuth({ jwtSecret: container.jwtSecret, users: container.users }))
    .post("/", zValidator("json", createCorrectionBodySchema), async (c) => {
      const result = await container.transactions.createCorrection(c.get("userId"), c.req.valid("json"));
      if (!result.ok) return c.json({ error: result.error }, 404);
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

function presentTransaction(transaction: Transaction) {
  return {
    id: transaction.id,
    type: transaction.type,
    origin: transaction.origin,
    confidence_level: transaction.confidenceLevel,
    description: transaction.description,
    merchant: transaction.merchant,
    amount: formatCentsToDecimal(transaction.amountCents),
    purchase_date: transaction.purchaseDate,
    competence_month: transaction.competenceMonth,
    statement_period: transaction.statementPeriod,
    account_id: transaction.accountId,
    card_id: transaction.cardId,
    location: transaction.location,
    tags: transaction.tags,
    created_at: transaction.createdAt.toISOString(),
    updated_at: transaction.updatedAt.toISOString(),
  };
}
