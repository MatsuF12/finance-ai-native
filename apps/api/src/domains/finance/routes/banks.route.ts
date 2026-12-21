import { Hono } from "hono";
import type { Container } from "@/app/container";
import { createRequireAuth, type AuthEnv } from "@/app/middleware/auth.middleware";
import { BANKS, type BankOption } from "@/domains/finance/utils/banks.constant";

export function createBanksRoute(container: Container) {
  return new Hono<AuthEnv>()
    .use(createRequireAuth({ jwtKeys: container.jwtKeys, jwtIssuer: container.jwtIssuer, users: container.users }))
    .get("/", (c) => c.json(listBanks()));
}

function listBanks(): BankOption[] {
  return [...BANKS].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}
