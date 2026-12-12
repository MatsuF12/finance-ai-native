ORCHESTRATION ADDENDUM (read right after prompt.md)

Overrides from the user on 2026-12-11. They outrank prompt.md where they conflict.

1. MODELS
- Implementation is done only by Claude Haiku 5.5 (medium, or high at most). Sonnet 5.5 only orchestrates subagents and never writes product code.
- If you are told to run on another model, or you see Sonnet doing implementation, stop and report.

2. ARCHITECTURE DECISIONS TAKEN BY THE USER
- Monorepo with pnpm workspaces: apps/web (Next.js), apps/api (backend), apps/worker (Cloudflare Worker for inference). Each app uses the src/ layout of coding-standards.md (app, domains, shared, infra, index.ts ports).
- Backend: Hono on Node, TypeScript strict, request validation with Zod. The web app calls the API through a typed client that imports only the API's exported route type (type-only import). No shared runtime package.
- Auth: Supabase Auth with e-mail and password, or Google. The API validates the Supabase JWT on every data route. Password rule (min 8 chars, one letter, one number) comes from the auth wireframe prompt.
- Database: Postgres on Supabase. Migrations are plain SQL files in apps/api/db/migrations, written from schema.dbml. There is no Docker here: integration tests use PGlite (@electric-sql/pglite) running the same migrations.
- Tenant isolation: application layer. Every repository query filters by user_id, and a test proves user B cannot read user A (FS-20). No Postgres RLS for now (undecided, goes post-MVP).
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
