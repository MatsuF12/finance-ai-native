import { Hono } from "hono";
import type { Container } from "@/app/container";
import { createAccountsRoute } from "@/app/routes/accounts.route";
import { createCardsRoute } from "@/app/routes/cards.route";
import { createImportsRoute } from "@/app/routes/imports.route";
import { createTransactionsRoute } from "@/app/routes/transactions.route";

export { createContainer, type Container } from "@/app/container";
export { loadConfig, type Config } from "@/app/env.config";

export function createApp(container: Container) {
  return new Hono()
    .get("/health", (c) => c.json({ status: "ok" }))
    .route("/accounts", createAccountsRoute(container))
    .route("/cards", createCardsRoute(container))
    .route("/transactions", createTransactionsRoute(container))
    .route("/imports", createImportsRoute(container));
}

export type AppType = ReturnType<typeof createApp>;
