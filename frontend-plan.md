# Front-end plan (MVP)

Orchestrated by Claude Haiku 5.5 (permanent; GPT-6.3 Astra never orchestrates), implemented by Haiku 5.5 subagents, one slice at a time. Estado em 2026-12-18: os testes foram escritos junto com cada fatia (suítes web, API e worker), não só em S8. Pendências em [pendencias-em-aberto.md](pendencias-em-aberto.md).

## Sources (read before coding)

- Wireframes HTML (read-only): `/home/matsu/projects/second-brain/finance-ai-native/wireframes/*.html` (mobile-375, tablet-768, desktop-1024 per screen).
- Stitch prompts (visual system v2, states, component names): `/home/matsu/projects/second-brain/finance-ai-native/wireframes/prompts/*.md`. Start with `dashboard-stitch-prompt-v2.md` (tokens), `auth-context-update.md`, `animations-stitch-prompt.md`.
- Architecture: `second-brain/finance-ai-native/coding-standards.md`, `orchestration.md` (this repo).
- Rules: `@/` alias only, role suffixes, kebab-case files, Server Components by default (`"use client"` only for interactivity), logic in hooks, shared primitives in `apps/web/src/shared/ui`, domain code in `apps/web/src/domains/<domain>`, max line 120, no em dash, UI text pt-BR, money from integer cents formatted `R$ 4.820,50`, dates dd/mm, every status has a text label, limits are informational only (FS-41), nothing saved before user confirms.

## Visual system v2 (tokens)

Orange accent `#E8603C` (action and highlight only), charcoal gradient sidebar/tiles, off-white glass panel, radial light-grey canvas, radii 20-24 cards / 40 desktop panel / full pills, soft wide shadows, tabular numerals, warning amber, error red, positive green. Breakpoints Tailwind sm 640, md 768 (rail), lg 1024 (sidebar pill). Mobile: floating bottom tab bar (Painel, Lancamentos, Importar, Assistente, Mais).

## API available (apps/api, base URL via existing api-client)

accounts (POST, GET, GET/:id, PATCH/:id), cards (POST, GET, GET/:id, payment), transactions (POST, GET, GET/:id), imports (upload, list, get, line review/category/counterpart, complete, batch/confirm), transfers (GET, pairing, PATCH), budget (GET, PUT period, PUT category, close), summaries (GET), assistant (messages, imports confirm), dashboard (GET), commitments (GET), installments (POST). Missing endpoint = show empty state, do not invent backend.

## Slices

| Slice | Scope                                                                                                                                                                       | Level  |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| S1    | Tokens, `shared/ui` primitives, formatters, AppShell (sidebar pill, tablet rail, bottom tab bar), route groups `(app)` and `(auth)`                                         | medium |
| S2    | Auth: Supabase client (`@supabase/supabase-js`), login (email/password + Google), forgot, reset, profile, route guard, token into api-client, bubble transition             | high   |
| S3    | Dashboard v2: greeting, goal card, projected balance, daily figure, quick actions, summary tiles (ring, envelopes, daily bars, next due), recent transactions, empty states | high   |
| S4    | Budget envelopes, account detail (real vs projected), card detail (invoices, installments)                                                                                  | medium |
| S5    | PDF import (account drop cards), transaction review, transfer review and pending legs                                                                                       | high   |
| S6    | Assistant layer (right column desktop, bottom sheet mobile, closed state)                                                                                                   | medium |
| S7    | Animations (View Transitions, stagger, shared elements), state polish, responsive pass                                                                                      | low    |
| S8    | Tests, typecheck, lint, format, build, final review                                                                                                                         | medium |

## Status (2026-12-18)

Código existe para todas as fatias. Isso não é aprovação de revisão.

| Slice | Código no repo                                                                                                                    | Situação                                                                                                              |
| ----- | --------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| S1    | Tokens, `shared/ui`, formatadores, AppShell com sidebar, rail e barra inferior, grupos `(app)` e `(auth)`                         | Implementado. Visual não validado (pendências, item 33).                                                              |
| S2    | Supabase, login (e-mail e senha, Google), esqueci a senha, redefinir senha, perfil, callback, guarda de rota, token no api-client | Implementado. Login real não validado em navegador. Transição de bolha: pendente de validação visual.                 |
| S3    | Dashboard com saudação, meta, saldo projetado, figura diária, ações rápidas, tiles e lançamentos recentes                         | Implementado. Painel demonstrativo só em `dev:mock`.                                                                  |
| S4    | Envelopes de orçamento, detalhe de conta, detalhe de cartão                                                                       | Implementado.                                                                                                         |
| S5    | Importação de PDF por cartão de conta, revisão de lançamentos, revisão de transferências e pernas pendentes                       | Implementado. Revisão chama `/complete`. Sem extrato real para validar parser (item 17).                              |
| S6    | Camada do assistente (coluna à direita no desktop, bottom sheet no mobile, estado fechado)                                        | Implementado.                                                                                                         |
| S7    | View Transitions, stagger e polimento de estados                                                                                  | Implementado em CSS. Validação visual pendente (item 33).                                                             |
| S8    | Testes, typecheck, lint, format, build                                                                                            | Parcial. Validação serial de 2026-12-18 passou (481 API, 236 web, 38 worker). Falta validação visual e revisão final. |

Lacunas que afetam o frontend: pergunta de conteúdo do resumo (item 1), cadência do resumo fixa diária (item 5), escolha do fallback de inferência (itens 18 e 32), e validação em navegador (item 33). Lista completa em [pendencias-em-aberto.md](pendencias-em-aberto.md).
