import { Hono } from "hono";
import type { Container } from "@/app/container";
import { createAccountsRoute } from "@/app/routes/accounts.route";

export function createApp(container: Container) {
  return new Hono().get("/health", (c) => c.json({ status: "ok" })).route("/accounts", createAccountsRoute(container));
}

export type AppType = ReturnType<typeof createApp>;
export { createContainer, type Container } from "@/app/container";
export { loadConfig, type Config } from "@/app/env.config";
