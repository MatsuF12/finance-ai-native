# Worker (apps/worker)

Cloudflare Worker for inference (FS-01, FS-23) and the daily cron that calls the API (ADR-046, FS-22).

## Local setup

1. Copy `.dev.vars.example` to `.dev.vars`. The file is git-ignored.
2. Fill the secrets with `openssl rand -hex 32`. `WORKER_SHARED_SECRET` and `CRON_SECRET` must match the API.
3. Set `API_BASE_URL` to the local API origin. Plain HTTP is accepted only for `localhost` in development.
4. Run Ollama with `qwen2.5:14b` for development inference. `OLLAMA_MODEL=gemma4:e2b` is also accepted, as an approved exception (ADR-025). Any other model fails at startup.

Production secrets never go in `.dev.vars` or `wrangler.jsonc`. Use `wrangler secret put` (it deploys a new version).

## Scripts

| Script           | What it does                                               |
| ---------------- | ---------------------------------------------------------- |
| `pnpm dev`       | Runs `wrangler dev` with `.dev.vars`.                      |
| `pnpm typecheck` | `tsc --noEmit` with the generated Workers types.           |
| `pnpm test`      | Vitest, Workers-free unit and integration tests.           |
| `pnpm build`     | `wrangler deploy --dry-run`, packaging only.               |
| `pnpm deploy`    | Deploys to Cloudflare. Run only with the owner's approval. |

Serial test run, the same one used on a small machine:

```bash
NODE_OPTIONS=--max-old-space-size=2048 pnpm exec vitest run --pool=forks --maxWorkers=1
```

## Configuration rules

- Production must use `@cf/zai-org/glm-4.7-flash` on Workers AI. Ollama settings in production fail at startup.
- The cron runs at `10 3 * * *` UTC (00:10 in Brasília). It calls `POST /budget/close`, then `POST /summaries/generate`. A failure in one does not stop the other.
- Cron logs are JSON with the job name and the reason only. They never include statement or balance data.
- Inference uses temperature 0. Ollama runs with a 32K context window.
- `FALLBACK_PROVIDER=workers-ai` reuses the primary `AI` binding and its quota. It does not help when the free quota is exhausted. A separate provider is not chosen yet (see `pendencias-em-aberto.md`, items 18 and 32).
- Ollama is never accepted as a production fallback.
