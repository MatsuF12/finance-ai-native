---
name: adr-review
description: Cross-check every change in Finance AI-Native against its matching ADR and the functional specification before approval. Use when reviewing code, schema, prompts or specs that touch domains, persistence, AI tools or authentication.
---

# ADR review (Finance AI-Native)

Goal: no change is approved until it is checked against the ADR that governs it. Report in pt-BR.

## Sources of truth (read before reviewing)

- `/home/matsu/projects/second-brain/finance-ai-native/architecture-decision-records.md` (ADR index and sections)
- `/home/matsu/projects/second-brain/finance-ai-native/functional-specification.md` (FS-xx, with acceptance criteria and negative tests)
- `/home/matsu/projects/second-brain/finance-ai-native/schema.dbml` (tables and fields)
- `/home/matsu/projects/second-brain/finance-ai-native/decisions.md` (dated decisions behind the ADRs)
- `/home/matsu/projects/second-brain/finance-ai-native/coding-standards.md` (code rules)

## Steps

1. **Collect the change.** Use the diff the user names. Default: `git -C /home/matsu/projects/finance-ai-native diff` (branch or staged). List changed files and the domain each one belongs to (`src/domains/<name>`, `src/infra`, `src/shared`, `src/app`).
2. **Map to ADRs.** For each changed area, find the ADRs whose topic matches (search the ADR index titles and the `Decisão de origem` links). For each match, record: ADR number, status, and the decision text.
3. **Map to FS.** For each matched ADR, list the FS-xx entries that depend on it. Read their acceptance criteria and negative tests.
4. **Check the ADR status.**
   - `aceito`: continue.
   - `proposto`: block. The user must accept the ADR first.
   - `substituído` or `depreciado`: block. Point to the replacing ADR.
5. **Check the change against the ADR.** For each rule in the decision and each negative test, state one of: conforms, violates (quote the line), or not covered.
6. **Check the code standards.** Use `coding-standards.md`: no `any`, Zod at each boundary, imports through `index.ts`, top-down layout, one integration test per FS decision.
7. **Check the schema.** If the change alters persistence, compare it with `schema.dbml` and flag any field or table not present in the source.
8. **Decide.**
   - If any step is blocked or violates a rule: **BLOCK**. List each finding with its ADR and FS id.
   - If an architectural change has no matching ADR: **BLOCK**. Ask the user to write the ADR, or to mark the change as product-only.
   - Otherwise: **APPROVE**, with the ADR and FS ids checked.

## Output format

```text
Veredito: APROVADO | BLOQUEADO

ADRs verificados:
- ADR-0NN (status) · decisão · conforme | viola | não coberto

FS verificados:
- FS-xx · critério · teste negativo · resultado

Achados:
- arquivo:linha · problema · ADR/FS · ação sugerida
```

## Rules

- Never approve silently. Every approval lists the ADR and FS ids it checked.
- Never invent an ADR number. If none matches, say so.
- Do not edit the code during review. Report findings only.
- Do not commit. Commits happen only when the user asks.
