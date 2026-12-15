import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import {
  accountIdParamSchema,
  accountListQuerySchema,
  createAccountBodySchema,
  formatCentsToDecimal,
  updateAccountBodySchema,
  type Account,
} from "@/domains/finance";
import type { Container } from "@/app/container";
import { createRequireAuth, type AuthEnv } from "@/app/middleware/auth.middleware";

export function createAccountsRoute(container: Container) {
  return new Hono<AuthEnv>()
    .use(createRequireAuth({ jwtSecret: container.jwtSecret, users: container.users }))
    .post("/", zValidator("json", createAccountBodySchema), async (c) => {
      const account = await container.accounts.create(c.get("userId"), c.req.valid("json"));
      return c.json(presentAccount(account), 201);
    })
    .get("/", zValidator("query", accountListQuerySchema), async (c) => {
      const accounts = await container.accounts.list(c.get("userId"), c.req.valid("query").institution);
      return c.json(accounts.map(presentAccount));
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
        const result = await container.accounts.updateInstitution(
          c.get("userId"),
          c.req.valid("param").id,
          c.req.valid("json").institution,
        );
        if (!result.ok) return c.json({ error: "account-not-found" }, 404);
        return c.json(presentAccount(result.value));
      },
    );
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
