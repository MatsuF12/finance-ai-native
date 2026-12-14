import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { cardIdParamSchema, createCardBodySchema, formatCentsToDecimal, type Card } from "@/domains/finance";
import type { Container } from "@/app/container";
import { createRequireAuth, type AuthEnv } from "@/app/middleware/auth.middleware";

export function createCardsRoute(container: Container) {
  return new Hono<AuthEnv>()
    .use(createRequireAuth({ jwtSecret: container.jwtSecret, users: container.users }))
    .post("/", zValidator("json", createCardBodySchema), async (c) => {
      const result = await container.cards.create(c.get("userId"), c.req.valid("json"));
      if (!result.ok) return c.json({ error: result.error }, 404);
      return c.json(presentCard(result.value), 201);
    })
    .get("/", async (c) => {
      const cards = await container.cards.list(c.get("userId"));
      return c.json(cards.map(presentCard));
    })
    .get("/:id", zValidator("param", cardIdParamSchema), async (c) => {
      const result = await container.cards.getById(c.get("userId"), c.req.valid("param").id);
      if (!result.ok) return c.json({ error: result.error }, 404);
      return c.json(presentCard(result.value));
    });
}

function presentCard(card: Card) {
  return {
    id: card.id,
    name: card.name,
    issuer: card.issuer,
    brand: card.brand,
    account_id: card.accountId,
    closing_day: card.closingDay,
    due_day: card.dueDay,
    payment_day: card.paymentDay,
    // Limits are informative only (FS-41): they never block or trigger anything.
    limits: {
      informative: true,
      actual_limit: presentOptionalCents(card.actualLimitCents),
      configured_limit: presentOptionalCents(card.configuredLimitCents),
    },
    created_at: card.createdAt.toISOString(),
    updated_at: card.updatedAt.toISOString(),
  };
}

function presentOptionalCents(cents: number | null): string | null {
  return cents === null ? null : formatCentsToDecimal(cents);
}
