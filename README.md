# Finance AI-Native

AI-native personal finance management application.

## Development

Requires Node 22 and pnpm 10.

```bash
pnpm install --frozen-lockfile   # install all workspaces
pnpm --filter @finance/api dev   # API on http://localhost:3001 (reads apps/api/.env if present)
pnpm --filter @finance/web dev   # web on http://localhost:3000 (reads apps/web/.env if present)
pnpm typecheck                   # tsc in every workspace (web needs the API build first, the script does it)
pnpm lint                        # ESLint from the root
pnpm format:check                # Prettier check (pnpm format to fix)
pnpm test                        # Vitest in every workspace
```

## Configuration per workspace

- `apps/api/.env.example` and `apps/web/.env.example` list every variable, with placeholders only.
- Copy each example to the `.env` of its own workspace. Never commit a real `.env`.
- Only `NEXT_PUBLIC_*` values reach the browser. No secret goes there.

## Running without credentials

- Tests need no credentials: the API runs on PGlite with a test-only secret.
  `pnpm --filter @finance/api test` and `pnpm --filter @finance/web test`.
- Web with simulated login: `pnpm --filter @finance/web dev:mock`. Development only, and the API must be on loopback.
  The simulated token is never sent to the API. The dashboard shows a demonstration panel and makes no financial request.
  Other screens need a running API; without one they show network errors.
- The API server needs `DATABASE_URL` (any local Postgres works) and `SUPABASE_URL` (the https origin of the Supabase project, used to fetch its JWKS). It runs migrations at boot.

## Startup checks

- API (`NODE_ENV=production`): refuses to boot without a dedicated `CRON_SECRET` (different from `WORKER_SHARED_SECRET`),
  without secrets of at least 32 characters, without an exact `WEB_ORIGIN` over https, or without an https `WORKER_BASE_URL`.
- Web (`next build` and `next start`): refuses to build or start without an https `NEXT_PUBLIC_API_URL` (origin only).
  It also refuses mock login outside development, and a `service_role` key in `NEXT_PUBLIC_SUPABASE_ANON_KEY`.

## Status (2026-12-18)

- Serial validation: 481 API tests (PGlite), 236 web tests, 38 worker tests. Lint, typecheck and format pass. API and Next builds pass with placeholders and `NEXT_PUBLIC_MOCK_AUTH=0`.
- Production is not provisioned. Open items are in [pendencias-em-aberto.md](pendencias-em-aberto.md).
- The phase approvals recorded there are the user's. This README does not approve anything.

## Known limits

- Scripts run under `'unsafe-inline'` in the CSP until the proxy issues nonces (Next.js guide: content-security-policy).
- The cron failure limit (`auth_failure` table, 10 wrong secrets per route in 15 minutes) is an app-level brake, not edge protection.
  ADR-046 still requires a network or edge limit before deploy.
- The cron jobs process one user after another. A failure for one user stops the rest of the run. ADR-046 requires a per-user try/catch before deploy.
- The inference fallback `workers-ai` uses the same binding and quota as the primary. It does not cover quota exhaustion. A second provider is not chosen.
- Pending before deploy (ADR-046): confirm the Supabase Data API does not expose `public` to the anon key.
- Not verified in a browser yet: CSP in real navigation, login, logout, token refresh after expiry, `dev:mock`, and the visual layout at 375, 768 and 1024 px.
- Not verified on real Postgres or with a real PDF statement. Performance was not measured outside PGlite.
