import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { z } from "zod";
import {
  cardIdParamSchema,
  createCardBodySchema,
  formatCentsToDecimal,
  updateCardBodySchema,
  type Card,
} from "@/domains/finance";
import type { Container } from "@/app/container";
import { createRequireAuth, type AuthEnv } from "@/app/middleware/auth.middleware";
import { presentCardStatement, presentInstallmentGroup, presentTransaction } from "@/app/presenters/finance.presenter";

const statementPaymentBodySchema = z.object({
  account_id: z.uuid().nullish(),
  paid_at: z.iso.date(),
});

const statementParamSchema = z.object({ id: z.uuid(), periodStart: z.iso.date() });

export function createCardsRoute(container: Container) {
  return new Hono<AuthEnv>()
    .use(createRequireAuth({ jwtKeys: container.jwtKeys, jwtIssuer: container.jwtIssuer, users: container.users }))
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
      const result = await container.cards.getDetail(c.get("userId"), c.req.valid("param").id);
      if (!result.ok) return c.json({ error: result.error }, 404);
      return c.json({
        ...presentCard(result.value.card),
        projected_balance: formatCentsToDecimal(result.value.projectedCents),
      });
    })
    .patch("/:id", zValidator("param", cardIdParamSchema), zValidator("json", updateCardBodySchema), async (c) => {
      const result = await container.cards.update(c.get("userId"), c.req.valid("param").id, c.req.valid("json"));
      if (!result.ok) return c.json({ error: result.error }, 404);
      return c.json(presentCard(result.value));
    })
    .get("/:id/statements", zValidator("param", cardIdParamSchema), async (c) => {
      const result = await container.cardStatements.list(c.get("userId"), c.req.valid("param").id);
      if (!result.ok) return c.json({ error: result.error }, 404);
      return c.json(result.value.map(presentCardStatement));
    })
    .get("/:id/statements/:periodStart", zValidator("param", statementParamSchema), async (c) => {
      const { id, periodStart } = c.req.valid("param");
      const result = await container.cardStatements.detail(c.get("userId"), id, periodStart);
      if (!result.ok) return c.json({ error: result.error }, 404);
      return c.json({
        ...presentCardStatement(result.value.statement),
        purchases: result.value.purchases.map(presentTransaction),
      });
    })
    .post(
      "/:id/statements/:periodStart/payment",
      zValidator("param", statementParamSchema),
      zValidator("json", statementPaymentBodySchema),
      async (c) => {
        const { id, periodStart } = c.req.valid("param");
        const body = c.req.valid("json");
        const result = await container.statements.pay(c.get("userId"), {
          cardId: id,
          periodStart,
          accountId: body.account_id ?? null,
          paidAt: body.paid_at,
        });
        if (!result.ok) return c.json({ error: result.error }, paymentStatusOf(result.error));
        return c.json(
          {
            ...presentTransaction(result.value),
            account_label: result.value.accountId === null ? UNLINKED_ACCOUNT_LABEL : null,
          },
          201,
        );
      },
    )
    .get("/:id/installments", zValidator("param", cardIdParamSchema), async (c) => {
      const result = await container.installments.listByCard(c.get("userId"), c.req.valid("param").id);
      if (!result.ok) return c.json({ error: result.error }, 404);
      return c.json(result.value.map(presentInstallmentGroup));
    });
}

function presentCard(card: Card) {
  return {
    id: card.id,
    name: card.name,
    issuer: card.issuer,
    brand: card.brand,
    account_id: card.accountId,
    account_label: card.accountId === null ? UNLINKED_ACCOUNT_LABEL : null,
    closing_day: card.closingDay,
    due_day: card.dueDay,
    payment_day: card.paymentDay,
    limits: {
      informative: true,
      label: "Limite informativo",
      actual_limit: presentOptionalCents(card.actualLimitCents),
      configured_limit: presentOptionalCents(card.configuredLimitCents),
    },
    created_at: card.createdAt.toISOString(),
    updated_at: card.updatedAt.toISOString(),
  };
}

const UNLINKED_ACCOUNT_LABEL = "Sem conta vinculada";

function presentOptionalCents(cents: number | null): string | null {
  return cents === null ? null : formatCentsToDecimal(cents);
}

function paymentStatusOf(error: string): 404 | 409 | 422 {
  if (error === "statement-already-paid") return 409;
  if (error === "nothing-to-pay") return 422;
  return 404;
}
