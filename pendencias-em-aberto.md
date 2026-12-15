# Pendências em aberto

Estado em 2026-12-14, fim da rodada. Prioridade: P0 bloqueia fase ou entrega; P1 alta; P2 média; P3 baixa.
Criticidade: crítica (dado, segurança ou spec violada), alta (funcionalidade faltando), média (desvio ou risco), baixa (dívida).

## Fases

| Fase | Situação                                                                             |
| ---- | ------------------------------------------------------------------------------------ |
| P1   | Aprovada (FS-21 manual). Login/telas de autenticação não implementados (ver item 8). |
| P2   | Aprovada. Armazenamento de PDF ligado na P3.                                         |
| P3   | Aprovada. Parser sem extrato real validado.                                          |
| P4   | Aprovada na terceira revisão.                                                        |
| P5   | API aprovada. Sem telas de conta.                                                    |
| P6   | Reprovada na última revisão, com itens da lista abaixo.                              |
| P7   | Código entregue; revisão final não aprovada (UI não montada e conteúdo do resumo).   |

## Decisões que só você pode tomar

| #   | Item                                                                                                                                                  | Fase / FS             | Prioridade | Criticidade | Ação                                                                                                      |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- | ---------- | ----------- | --------------------------------------------------------------------------------------------------------- |
| 1   | Conteúdo do resumo (gasto, total, compromissos, reserva) não definido; `decisions.md` (2026-12-11 19:34) marca como pós-MVP                           | P6 (FS-22)            | P0         | crítica     | Decidir o conteúdo ou remover o resumo da P6. Hoje o código monta esses campos.                           |
| 2   | Linha de PDF sem conta: hoje a conta é reconhecida pelo nome no texto do extrato em um caminho (`lineNamesAccount` na detecção de transferência)      | P3, P5 (FS-47, FS-48) | P1         | alta        | Confirmar que a detecção de transferência pode usar o nome, ou exigir `account_id` também nesse caminho.  |
| 3   | Pagamento de fatura sem conta vinculada: aceito (decisão 10:53)                                                                                       | P6 (FS-40, FS-41)     | —          | —           | Resolvido.                                                                                                |
| 4   | Aceitar a exceção de segurança: o worker lê ids de usuários de todos os tenants (`listBudgetOwnerIds`, `listSummaryOwnerIds`) com o segredo do worker | P4, P6                | P1         | crítica     | Aceitar formalmente ou restringir a chamada. Quem tiver o segredo fecha orçamento e gera resumo de todos. |
| 5   | Cadência fixa do resumo (decisão 10:54): as emendas de FS-22 e FS-26 ainda não entraram na spec                                                       | docs                  | P2         | média       | Pedir a emenda de FS-22 (cadência fixa) e FS-26 (staging em `pdf_import`).                                |
| 6   | Emenda de FS-19 e FS-31: o persist de transações segue rota HTTP após confirmação, não tool do modelo                                                 | docs                  | P2         | média       | Registrar em decisions.md ou alinhar a spec.                                                              |
| 7   | Limite de edição de categoria: FS-17 exige confirmação antes de gravar; hoje a edição só cabe antes do save                                           | P7 (FS-17, FS-27)     | P2         | média       | Confirmar o fluxo.                                                                                        |
| 8   | Login e telas de autenticação não implementados                                                                                                       | P1 (web), FS-14       | P1         | alta        | Registrar a decisão de login antes de implementar (regra do prompt).                                      |
| 9   | Entrada de decisão para B7 (`normal`, `statement_payment`) ausente em `decisions.md`                                                                  | docs                  | P2         | média       | Pedir entrada à documentação.                                                                             |
| 10  | Horário do cron (00:10 Brasília)                                                                                                                      | worker                | P3         | baixa       | Confirmar.                                                                                                |

## Pendências técnicas

| #   | Item                                                                                                                                                                                                             | Fase / FS         | Prioridade         | Criticidade | Ação                                                                                      |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- | ------------------ | ----------- | ----------------------------------------------------------------------------------------- |
| 11  | `WORKER_SHARED_SECRET`, `CRON_SECRET`, `WORKER_BASE_URL` e `API_BASE_URL` sem valor em produção                                                                                                                  | worker, API       | P0 antes do deploy | crítica     | Criar com `wrangler secret put` (worker e API).                                           |
| 12  | Região do Supabase (São Paulo) não verificada                                                                                                                                                                    | P1 (FS-21)        | P0 antes do deploy | crítica     | Conferir no console.                                                                      |
| 13  | Bucket R2 de produção e credenciais                                                                                                                                                                              | P2, P3 (FS-15)    | P0 antes do deploy | alta        | Criar e preencher as variáveis.                                                           |
| 14  | Adaptador `pg` e migrations 0001 a 0009 nunca rodaram em Postgres real (só PGlite)                                                                                                                               | P1 a P7           | P0 antes do deploy | alta        | Rodar em um Postgres de teste.                                                            |
| 15  | Parser de PDF sem extrato real para validar (datas, valores, linha de total)                                                                                                                                     | P3 (FS-10, FS-38) | P1                 | alta        | Enviar extrato anonimizado.                                                               |
| 16  | UI web: telas de cartão, contas, transferência, chat e revisão de importação não montadas. `InformativeLimit`, `AccountDropCard`, `ImportBatchBar` e `ImportReviewTable` sem rota. Revisão não chama `/complete` | P4 a P7           | P1                 | alta        | Criar as telas. Sem elas, FS-27 e FS-48 só cumprem no backend.                            |
| 17  | Teste `FS-19 ... a read tool call runs for the tenant` estoura 5 s só na suíte completa (swap quase cheia)                                                                                                       | P7                | P2                 | média       | Subir o timeout ou reduzir carga da suíte.                                                |
| 18  | Fallback de inferência sem fornecedor (B9)                                                                                                                                                                       | P7 (FS-01)        | P1                 | alta        | Escolher o fornecedor.                                                                    |
| 19  | Linhas presas em `processing` após falha (status sem uso, sem limpeza)                                                                                                                                           | P3, P7            | P2                 | média       | Remover o status ou criar limpeza.                                                        |
| 20  | FS-28 critério 2 (mesmo período e cartão gera conflito) sem código                                                                                                                                               | P3                | P2                 | média       | Implementar chave de idempotência.                                                        |
| 21  | Lista final de categorias (enum provisório: food, transport, housing)                                                                                                                                            | P3 (FS-17)        | P2                 | média       | Definir a lista.                                                                          |
| 22  | Alerta de ritmo (B3): regra AND entre 80% e projeção                                                                                                                                                             | P4                | P2                 | média       | Confirmar.                                                                                |
| 23  | "Quanto posso gastar" e `spend_left` ainda filtram por `competence_month`                                                                                                                                        | P4, P6            | P2                 | média       | Escolher o recorte.                                                                       |
| 24  | Schema divergente: `statement`, `installment_plan`, `installment`, `reserve_movement`, `pdf_import`, `financial_summary`, `account` (tipo e âncora)                                                              | docs              | P2                 | média       | Registrar no `schema.dbml` ou alinhar. Hoje só há ressalva nos cabeçalhos das migrations. |
| 25  | Lançamentos de PDF sem `pdf_import_id` (rastreio perna→importação)                                                                                                                                               | P5, P7            | P3                 | baixa       | Avaliar se a auditoria exige.                                                             |
| 26  | Objeto órfão no storage em corrida de importação                                                                                                                                                                 | P3                | P3                 | baixa       | Remover objeto quando a gravação falhar.                                                  |
| 27  | Lista de sufixos não cobre presenter, hook e component                                                                                                                                                           | convenção         | P3                 | baixa       | Ampliar a convenção.                                                                      |
| 28  | `pnpm lint` falhou de forma intermitente com `JSON parse failed: EOF` localmente. No CI passa                                                                                                                    | ambiente          | P3                 | baixa       | Monitorar.                                                                                |
| 29  | Recalcular projeção em todo lançamento de conta ou cartão (além dos três gatilhos do FS-42)                                                                                                                      | P5, P6            | P2                 | média       | Registrar a decisão.                                                                      |
| 30  | Sem limite de taxa nos jobs do cron (`POST /budget/close`, `POST /summaries/generate`): em serverless o limite em processo não protege (ADR-046)                                                                 | API, P4, P6       | P0 antes do deploy | alta        | Restringir a rede ou pôr limite na borda antes do deploy.                                 |

## Atualização 2026-12-14 (noite)

| #   | Item                                                                                                      | Prioridade         | Criticidade | Ação                                                                                                      |
| --- | --------------------------------------------------------------------------------------------------------- | ------------------ | ----------- | --------------------------------------------------------------------------------------------------------- |
| A1  | Conferir no Supabase se o schema `public` está exposto na Data API com a chave anon (ADR-046, pré-deploy) | P0 antes do deploy | crítica     | Conferir no console e fechar com RLS sem policy se estiver exposto.                                       |
| A2  | Rate limit dos jobs do cron (`budget.route.ts`, `summary.route.ts`): shortcut sem limite em processo      | P0 antes do deploy | alta        | Restrição de rede ou limite na borda.                                                                     |
| A3  | Mínimo de 6 caracteres para casar nome de conta na linha do PDF (número não definido em decisão)          | P2                 | média       | Decidido em 2026-12-15: 6 caracteres. Constante `MIN_COUNTERPART_NAME_LENGTH` em `account-match.util.ts`. |
| A4  | Perna de transferência nasce no save da revisão, não na confirmação da contraparte (segue FS-27)          | P2                 | média       | Decidido em 2026-12-15.                                                                                   |
| A5  | Sugestão não confirmada vira lançamento normal no save                                                    | P2                 | média       | Decidido em 2026-12-15.                                                                                   |
| A6  | FS-19 com timeout de 5 s na suíte completa (item 17)                                                      | P2                 | média       | Ver item 17.                                                                                              |

## Decisões já tomadas nesta sessão

- Pagamento de fatura fica fora do total de gasto do mês.
- Órfã de parcela só para linha de PDF sem correspondência (FS-39).
- Estouro: a reserva cobre o que pode; o restante vai ao saldo principal.
- Fechamento da janela de orçamento roda por job (`POST /budget/close`), não no GET.
- Ritmo usa o período do orçamento da categoria.
- ADR-034, 035 e 036 aceitos em 2026-12-14.
- Tipos `normal` e `statement_payment` aprovados (B7).
- Pareamento de linhas de PDF é automático quando casa conta e valor (FS-47).
- Pagamento de cartão sem conta é aceito, marcado como "Sem conta vinculada" (FS-40, FS-41).
- Cadência do resumo fixa por enquanto (FS-22).
- FS-26: staging em `pdf_import` até a confirmação.
- FS-48: extração só na confirmação do lote.
- FS-19: function calling real; o modelo de produção (GLM 4.7 Flash) suporta tools.
