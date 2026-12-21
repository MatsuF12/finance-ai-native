ORCHESTRATION ADDENDUM (read right after prompt.md)

Overrides from the user on 2026-12-11. They outrank prompt.md where they conflict.

1. MODELS
- ORCHESTRATOR: Claude Haiku 5.5, always. This is permanent (decision 2026-12-20 19:44). It plans, orders work by screen, delegates execution to subagents and reviews their evidence. It does not write product code itself.
- GPT-6.3 Astra (any GPT model) NEVER orchestrates, under any circumstance. It may execute front-end work only when the Haiku orchestrator delegates it explicitly, and never as the coordinator of other agents.
- Implementation is done only by Claude Haiku 5.5 subagents (medium, or high at most).
- Superseded, kept for history only: Sonnet 5.5 orchestrated (2026-12-11 to 2026-12-20). GPT-6.3 Astra was used as orchestrator on 2026-12-20 and caused a loss of USD 3; that setup is void.
- If any process uses another model as orchestrator, interrupt it and redirect to Claude Haiku 5.5. Stop and report.

2. ARCHITECTURE DECISIONS TAKEN BY THE USER
- Monorepo with pnpm workspaces: apps/web (Next.js), apps/api (backend), apps/worker (Cloudflare Worker for inference). Each app uses the src/ layout of coding-standards.md (app, domains, shared, infra, index.ts ports).
- Backend: Hono on Node, TypeScript strict, request validation with Zod. The web app calls the API through a typed client that imports only the API's exported route type (type-only import). No shared runtime package.
- Auth: Supabase Auth with e-mail and password, or Google. The API validates the Supabase JWT on every data route. Password rule (min 8 chars, one letter, one number) comes from the auth wireframe prompt.
- Database: Postgres on Supabase. Migrations are plain SQL files in apps/api/db/migrations, written from schema.dbml. There is no Docker here: integration tests use PGlite (@electric-sql/pglite) running the same migrations.
- Tenant isolation: application layer. Every repository query filters by user_id, and a test proves user B cannot read user A (FS-20). Isolation by user_id in the application is the security base now. Postgres RLS is a complement, live on the new Supabase project, formalized post-MVP (amendment in decisions.md, 2026-12-20 22:08).
- Naming: persisted and API field names are English snake_case (table `account`, route `/accounts`). Functions, variables and files are English. schema.dbml keeps the Portuguese names; map them when tracing a test to it.
- Tests: Vitest. Integration tests named FS-xx.<topic>.test.ts. Decisions without an FS use DEC-<yyyymmdd>-<hhmm>.<topic>.test.ts.

3. PHASE RULES
- Each phase may pull from later phases only what its own DoD needs, as the smallest slice. Report each pulled slice.
- P2 pulls the account entity from P5: table account with name, institution, parent_id (always null), actual_balance, projected_balance, projected_balance_at, timestamps. Do NOT add tipo, saldo_ancora or data_corte_ancora (ADR-034 and ADR-035 are still proposed). cartao.conta_id is a nullable FK (FS-40, FS-41).
- ADR-034, ADR-035 and ADR-036 stay blocked until the orchestrator gets the user's acceptance.
- Daily-spend figure (decision 2026-12-11 00:51) and pace alert (2026-12-11 00:52): implement from the decision text, only when the orchestrator assigns them. Plan: pace alert in P4, daily figure in P6.
- The microphone icon appears in the wireframes, but the implementation skips it in the MVP: render no microphone and no audio input.
- Anything with no recorded decision (prompt.md section 12, B14, B11) is post-MVP. Do not build it.
- CSV stays out of the MVP (PDF only).

4. TOKEN ECONOMY
- Do not read whole source documents. Read prompt.md sections 4 to 8, the FS-xx and ADRs of your task (use Grep for the heading, then Read a small range), and only the schema.dbml tables you touch.
- Prefer small, complete files. No dead code, no speculative abstractions.
- Keep the final report under 40 lines: files created, FS ids covered, test names, command results (typecheck, lint, tests), blockers.

5. SKILLS (mandatory, every agent)
- Read first: /home/matsu/.agents/skills/ponytail/SKILL.md, /home/matsu/.agents/skills/ultracave/SKILL.md, /home/matsu/.agents/skills/humanizer/SKILL.md.
- ponytail: smallest complete change, scope first. ultracave: terse reports. humanizer: every sentence of prose you write (comments, docs, messages) reads plain, no dashes, no filler.
- Patterns below serve ponytail: use one only when it removes real duplication or protects a boundary. No speculative abstraction.

6. CODE QUALITY GUIDE (ADR-045 extends the folder layout)
Folder layout, apps/api/src:
- app/: composition root (container.ts wires ports to adapters), middleware/, routes/<resource>.ts (HTTP only: parse with Zod, call a service, map the result).
- domains/<name>/: types/ (Zod schemas and inferred types), utils/ (pure rules, no IO), services/ (use cases), ports/ (interfaces), repositories/ (SQL, always scoped by user_id), tests/unit, tests/integration, index.ts.
- infra/: adapters behind index.ts (db, storage, inference, queue, cache).
apps/web/src: app/ routes stay thin; domains/<name>/components; shared/ui/ for primitives with no domain logic (Button, Card, GlassPanel); shared/types/; design tokens of visual system v2 defined once in the Tailwind theme.
Dependency direction: routes -> services -> ports; adapters implement ports; utils import nothing with IO.

Principles:
- SOLID: one reason to change per module; depend on ports, not adapters (DIP); small interfaces (ISP); adapters replaceable (LSP/OCP).
- Guard clauses and early return. Max nesting 2. Functions short enough to read at a glance. Names say the business meaning.
- Hoisted top-down layout (coding-standards.md section 1).
- DRY on the second real repetition, never earlier. Constants once, in one place.
- Money is integer cents in the domain, converted only at the edge (DB numeric(14,2), UI format). Never float arithmetic.
- Time comes from an injected Clock port so date rules are testable.
- Parse, don't validate: Zod at every boundary, then trusted typed values inside. Domain rule failures return a Result (discriminated union); throw only for unexpected errors.
- Status fields (importacao_pdf, fatura, parcela, idempotency) use an explicit transitions table and an exhaustive switch with a never check.

Patterns, where they pay off:
- Ports and adapters plus Factory: createInferenceProvider(env) picks Workers AI, Ollama or the fallback; ObjectStorage (R2); ExtractSource (ADR-033) is a Strategy per format.
- Tenant-scoped repository factory: createRepositories(db, userId). Tenant isolation holds by construction (FS-20).
- Builder: test fixtures only (buildLancamento({...overrides})) and prompt assembly.
- Strategy for interchangeable rules (transfer pairing matcher, card cycle calculator).
- React: composition (compound components, children and slots, no boolean-prop explosion), logic in custom hooks, Server Components by default, Client Components only where state or events need them, accessible by default (labels, focus, roles).

7. HARD RULES
- No git commit, no push. Do not edit /home/matsu/projects/second-brain unless your task says so.
- No travessao in generated text.
- Run typecheck, lint and tests before reporting. Report real output, not assumptions.

8. FINAL REVIEWER (mandatory last stage, configured 2026-12-20 19:47)
- Trigger: dispatch the reviewer only after every correction worker of the current round has finished (front, worker, backend, performance, UX, UI). Never before, never in parallel with a worker.
- Model: claude-haiku-5-5-thinking-medium, subagent_type generalPurpose. GPT-6.3 Astra is forbidden for this role.
- Role: review and validate only. It implements nothing: no edits, no patches, no commits, no pushes. Its output is a verdict, not code.
- Scope: read the changed files (git diff of the round), run the relevant tests, typecheck and lint of each touched app, and check each change against decisions.md and pendencias-em-aberto.md.
- Report, in pt-BR, under 40 lines: passed items, items needing adjustment (file, line, reason), blocked items left untouched, and the exact test output summary. Mark an item as passed only with test evidence.
- If the reviewer finds failures, the orchestrator sends them back to the worker that owns the file. The reviewer is then dispatched again after the fix.

9. STITCH MCP (screen generation, configured 2026-12-20 19:53)
- Server: `stitch` in `~/.cursor/mcp.json`, URL `https://stitch.googleapis.com/mcp`, header `X-Goog-Api-Key` read from `${env:STITCH_API_KEY}`. The key never goes into the repository or into chat.
- Requires `STITCH_API_KEY` exported in the shell that starts Cursor, then a Cursor restart. Without it the server does not connect.
- Entry point: the user sends the Stitch project link in chat. The orchestrator takes the project ID from the URL (the number after `/projects/`) and passes it as `projectId` to the MCP tools. Example: `https://stitch.google.com/projects/17303442070064573950` gives `17303442070064573950`.
- Orchestrator flow: read the project state, send the prompt from `second-brain/finance-ai-native/stitch-bank-cards-prompt.md`, fetch the generated screens and report back. Generation can take minutes: poll `get_screen` every 30 s, up to 10 times, and do not retry the generation call on timeout.
- Subagents that need Stitch use the same server through the same config. Use the Haiku model, never GPT-6.3.

10. SUBAGENT CREATION (permanent, decided by the user on 2026-12-20 22:00)
- The main agent creates a subagent only when (a) it is already working on another task, or (b) a process or subagent is already running for the same request.
- Outside these cases, the main agent executes the task itself, without creating a subagent.
- The main agent does not interrupt a running subagent or worker, unless the user explicitly asks for it.
- Exception: a subagent started by mistake (for example, from a cut-off transcript or a misread request) may be interrupted. Report the interruption to the user. This does not forbid stopping accidental work.
- When in doubt about (a) or (b), do not create a subagent.
- Rule file: `.cursor/rules/subagents-only.mdc`.

11. PENDING PLAN (2026-12-20 22:10)

Source: `pendencias-em-aberto.md` (state of 2026-12-18), plus the 2026-12-20 entries in `second-brain/finance-ai-native/decisions.md`. This section changes no code. The orchestrator decides nothing on the user's behalf.

| ID | Front | Status | Owner |
| --- | --- | --- | --- |
| F1 | Budget: create custom category (for example fuel) | not implemented, awaiting user decision (MVP scope or post-MVP) | user |
| F2 | PDF import: card with status badge clutters the page; no error column in `pdf_import` | awaiting user decision | user |
| F3 | Page transition delay (about 400 ms, measured in dev) | accepted (dev reference); production check deferred | implementation subagent (measurement running) |
| F4 | New account: bank as BankSelect instead of free text | blocked (no bank list endpoint; conflict with 2026-12-10 23:51) | user |
| F5 | Open decisions from pendencias (a to g: daily summary, premium variant, zero cloud limit, fallback provider, RLS, budget categories, ADR-036). RLS (e) resolved as complement, formalize post-MVP (amendment in decisions.md, 2026-12-20 22:08). Correction 2026-12-20 23:00: 19 tables with RLS and 17 `tenant_isolation` policies on the new project; migration 0023 applied | awaiting user decision for a to d, f, g; e resolved and corrected | user |
| F6 | Leaked password protection off in the new Supabase Auth project (2026-12-20 23:00) | awaiting user action in the dashboard | user |
| F7 | Design and product decisions: accent color, app name and icon, sidebar background, import batch mode, custom categories in spend, fixed bank list, test account, Google sign-in (2026-12-20 23:00) | awaiting user decision for each item (options in decisions.md, 2026-12-20 23:00) | user |
| F8 | Profile dropdown: body scroll on `/accounts` (2026-12-20 23:00) | not reproduced on mock; validate on logged session | to be assigned |
| F9 | Penetration and security tests (prompt injection, cross-user leakage, XSS, CSRF, CORS, headers, RLS, keys) | planned, last | to be assigned |

Rules:

- Final review dispatched only after all front workers finish (section 8).
- F3 is accepted with the dev measurement as reference (decision 2026-12-20 22:12). The production build measurement is deferred post-MVP, because production needs an https API and real login. The hypothesis `loading.tsx` with an immediate fallback is not validated.
- F1 and F5(f) share one decision. Answer F1 first.
