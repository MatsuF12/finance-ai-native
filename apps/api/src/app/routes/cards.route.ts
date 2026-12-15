import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { z } from "zod";
import { cardIdParamSchema, createCardBodySchema, formatCentsToDecimal, type Card } from "@/domains/finance";
import type { Container } from "@/app/container";
import { createRequireAuth, type AuthEnv } from "@/app/middleware/auth.middleware";
import { presentTransaction } from "@/app/presenters/finance.presenter";

// account_id is optional: without it the payment uses the card's linked account, and with neither it is marked as unlinked (FS-41).
const statementPaymentBodySchema = z.object({
  account_id: z.uuid().nullish(),
  paid_at: z.iso.date(),
});

const statementParamSchema = z.object({ id: z.uuid(), periodStart: z.iso.date() });

export function createCardsRoute(container: Container) {
  return (
    new Hono<AuthEnv>()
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
      // Paying a statement posts its outflow on the payment date (FS-29).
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
      .get("/:id", zValidator("param", cardIdParamSchema), async (c) => {
        const result = await container.cards.getById(c.get("userId"), c.req.valid("param").id);
        if (!result.ok) return c.json({ error: result.error }, 404);
        return c.json(presentCard(result.value));
      })
  );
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
    // Limits are informative only (FS-41): they never block or trigger anything.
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
