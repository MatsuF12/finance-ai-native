import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { classifyTransferBodySchema, transferIdParamSchema } from "@/domains/finance";
import type { Container } from "@/app/container";
import { createRequireAuth, type AuthEnv } from "@/app/middleware/auth.middleware";
import { presentTransfer } from "@/app/presenters/finance.presenter";

export function createTransfersRoute(container: Container) {
  return new Hono<AuthEnv>()
    .use(createRequireAuth({ jwtKeys: container.jwtKeys, jwtIssuer: container.jwtIssuer, users: container.users }))
    .get("/", async (c) => {
      const transfers = await container.transfers.list(c.get("userId"));
      return c.json(transfers.map(presentTransfer));
    })
    .post("/pairing", async (c) => {
      const pairs = await container.transfers.runFallback(c.get("userId"));
      return c.json({ pairs });
    })
    .patch(
      "/:id",
      zValidator("param", transferIdParamSchema),
      zValidator("json", classifyTransferBodySchema),
      async (c) => {
        const result = await container.transfers.classify(
          c.get("userId"),
          c.req.valid("param").id,
          c.req.valid("json").type,
        );
        if (!result.ok) return c.json({ error: result.error }, 404);
        return c.json(presentTransfer(result.value));
      },
    );
}
