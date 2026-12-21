import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import {
  accountIdParamSchema,
  accountListQuerySchema,
  createAccountBodySchema,
  formatCentsToDecimal,
  transactionListQuerySchema,
  updateAccountBodySchema,
  type Account,
  type AccountMovement,
  type ProjectionBreakdown,
} from "@/domains/finance";
import type { Container } from "@/app/container";
import { createRequireAuth, type AuthEnv } from "@/app/middleware/auth.middleware";

export function createAccountsRoute(container: Container) {
  return new Hono<AuthEnv>()
    .use(createRequireAuth({ jwtKeys: container.jwtKeys, jwtIssuer: container.jwtIssuer, users: container.users }))
    .post("/", zValidator("json", createAccountBodySchema), async (c) => {
      const account = await container.accounts.create(c.get("userId"), c.req.valid("json"));
      return c.json(presentAccount(account), 201);
    })
    .get("/", zValidator("query", accountListQuerySchema), async (c) => {
      const accounts = await container.accounts.list(c.get("userId"), c.req.valid("query").institution);
      return c.json(accounts.map(presentAccount));
    })
    .get(
      "/:id/movements",
      zValidator("param", accountIdParamSchema),
      zValidator("query", transactionListQuerySchema),
      async (c) => {
        const userId = c.get("userId");
        const { id } = c.req.valid("param");
        const account = await container.accounts.getById(userId, id);
        if (!account.ok) return c.json({ error: "account-not-found" }, 404);
        const { competence_month } = c.req.valid("query");
        const movements = await container.transactions.listAccountMovements(userId, id, competence_month);
        return c.json({ competence_month, movements: movements.map(presentMovement) });
      },
    )
    .get("/:id/projection", zValidator("param", accountIdParamSchema), async (c) => {
      const result = await container.accounts.projectionOf(c.get("userId"), c.req.valid("param").id);
      if (!result.ok) return c.json({ error: "account-not-found" }, 404);
      return c.json(presentProjection(result.value));
    })
    .get("/:id", zValidator("param", accountIdParamSchema), async (c) => {
      const result = await container.accounts.getById(c.get("userId"), c.req.valid("param").id);
      if (!result.ok) return c.json({ error: "account-not-found" }, 404);
      return c.json(presentAccount(result.value));
    })
    .patch(
      "/:id",
      zValidator("param", accountIdParamSchema),
      zValidator("json", updateAccountBodySchema),
      async (c) => {
        const result = await container.accounts.update(c.get("userId"), c.req.valid("param").id, c.req.valid("json"));
        if (!result.ok) return c.json({ error: result.error }, 404);
        return c.json(presentAccount(result.value));
      },
    );
}

function presentMovement(movement: AccountMovement) {
  return {
    id: movement.id,
    type: movement.type,
    purchase_date: movement.purchaseDate,
    description: movement.description,
    amount: formatCentsToDecimal(movement.amountCents),
    category: movement.category,
    transfer:
      movement.transfer === null
        ? null
        : {
            id: movement.transfer.id,
            type: movement.transfer.type,
            status: movement.transfer.status,
            classification_origin: movement.transfer.classificationOrigin,
            counterpart_account_id: movement.transfer.counterpartAccountId,
            counterpart_account_name: movement.transfer.counterpartAccountName,
          },
  };
}

function presentProjection(projection: ProjectionBreakdown) {
  return {
    real_balance: formatCentsToDecimal(projection.realCents),
    cards: projection.cards.map((card) => ({
      card_id: card.cardId,
      name: card.name,
      debt: formatCentsToDecimal(card.debtCents),
    })),
    projected_balance: formatCentsToDecimal(projection.projectedCents),
  };
}

function presentAccount(account: Account) {
  return {
    id: account.id,
    name: account.name,
    institution: account.institution,
    type: account.type,
    anchor_balance: formatCentsToDecimal(account.anchorBalanceCents),
    anchor_cutoff_date: account.anchorCutoffDate,
    actual_balance: formatCentsToDecimal(account.actualBalanceCents),
    projected_balance: formatCentsToDecimal(account.projectedBalanceCents),
    projected_balance_at: account.projectedBalanceAt?.toISOString() ?? null,
    created_at: account.createdAt.toISOString(),
    updated_at: account.updatedAt.toISOString(),
  };
}
