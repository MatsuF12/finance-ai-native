# Finance AI-Native

AI-native personal finance management application.

## Development

Requires Node 22 and pnpm 10.

```bash
pnpm install --frozen-lockfile   # install all workspaces
pnpm --filter @finance/api dev   # API on http://localhost:3001
pnpm typecheck                   # tsc in every workspace
pnpm lint                        # ESLint from the root
pnpm format:check                # Prettier check (pnpm format to fix)
pnpm test                        # Vitest in every workspace
```
