import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  callApi,
  cardPayload,
  countRows,
  createAccountFor,
  createTestApp,
  tokenFor,
  USER_A,
  USER_B,
  type TestApp,
} from "@/app/tests/support/test-app.support";
import { buildStatementPagesPdf } from "@/app/tests/support/statement-pdf.support";
import { carregarCasos, type ProvaCaso, type ProvaLancamento } from "@/app/tests/support/pdf-03-prova.support";

const COMPETENCIA = "2026-12-01";

interface TransacaoApi {
  purchase_date: string;
  description: string;
  amount: string;
}

interface ListaApi {
  total: string;
  transactions: TransacaoApi[];
}

describe("PDF-03 acurácia da API: PDF enviado pela rota, processado e gravado no banco", () => {
  let testApp: TestApp;

  beforeEach(async () => {
    testApp = await createTestApp();
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  for (const caso of carregarCasos()) {
    it(`${caso.gabarito.id} ${caso.fixture.descricao}`, async () => {
      const { gabarito } = caso;
      const accountId = await createAccountFor(testApp, USER_A, `Conta ${gabarito.id}`);
      const cardId = gabarito.cartao === undefined ? undefined : await criarCartao();
      const importId = await enviarPdf(caso, accountId, cardId);

      const lote = await callApi(testApp, USER_A, "POST", "/imports/batch/confirm", { import_ids: [importId] });

      if (gabarito.resultado === "erro") {
        expect(lote.status, `${gabarito.id}: lote deveria responder 422 com ${gabarito.erroEsperado}`).toBe(422);
        const body = (await lote.json()) as { results: { failure_code: string | null }[] };
        expect(body.results[0]?.failure_code, `${gabarito.id}: código de falha`).toBe(gabarito.erroEsperado);
        expect(await countRows(testApp, '"transaction"'), `${gabarito.id}: nada gravado`).toBe(0);
        expect(await countRows(testApp, "pdf_import_line"), `${gabarito.id}: nenhuma linha staged`).toBe(0);
        return;
      }

      expect(lote.status, `${gabarito.id}: lote deveria responder 200`).toBe(200);
      const completo = await callApi(testApp, USER_A, "POST", `/imports/${importId}/complete`);
      expect(completo.status, `${gabarito.id}: gravação no banco`).toBe(200);

      const lista = await listar(USER_A);
      const gravados = lista.transactions.map(paraLancamento);
      const esperados = gabarito.lancamentos ?? [];

      expect(gravados.length, `${gabarito.id}: quantidade de lançamentos gravados`).toBe(esperados.length);
      expect(ordenar(gravados), `${gabarito.id}: lançamentos gravados linha a linha`).toEqual(ordenar(esperados));
      expect(somaPorDia(gravados), `${gabarito.id}: soma por dia`).toEqual(somaPorDia(esperados));
      expect(centavos(lista.total), `${gabarito.id}: soma do período`).toBe(gabarito.statementTotalCents);
      expect(new Set(gravados.map(chave)).size, `${gabarito.id}: duplicatas`).toBe(gravados.length);

      const outro = await listar(USER_B);
      expect(outro.transactions, `${gabarito.id}: isolamento entre usuários`).toEqual([]);
      expect(centavos(outro.total), `${gabarito.id}: total de outro usuário`).toBe(0);
    });
  }

  async function criarCartao(): Promise<string> {
    const response = await callApi(testApp, USER_A, "POST", "/cards", cardPayload());
    return ((await response.json()) as { id: string }).id;
  }

  async function enviarPdf(caso: ProvaCaso, accountId: string, cardId?: string): Promise<string> {
    const form = new FormData();
    form.append(
      "file",
      new File([buildStatementPagesPdf(caso.fixture.pages)], "pdf-03.pdf", { type: "application/pdf" }),
    );
    form.append("account_id", accountId);
    if (cardId !== undefined && caso.gabarito.cartao !== undefined) {
      form.append("card_id", cardId);
      form.append("statement_period", caso.gabarito.cartao.periodoCiclo);
    }
    const response = await testApp.app.request("/imports", {
      method: "POST",
      headers: { Authorization: `Bearer ${await tokenFor(USER_A)}` },
      body: form,
    });
    expect(response.status, `${caso.gabarito.id}: upload deveria responder 201`).toBe(201);
    return ((await response.json()) as { id: string }).id;
  }

  async function listar(userId: string): Promise<ListaApi> {
    const response = await callApi(testApp, userId, "GET", `/transactions?competence_month=${COMPETENCIA}`);
    return (await response.json()) as ListaApi;
  }
});

function paraLancamento(transacao: TransacaoApi): ProvaLancamento {
  return {
    purchaseDate: transacao.purchase_date,
    description: transacao.description,
    amountCents: centavos(transacao.amount),
  };
}

function centavos(texto: string): number {
  const match = /^(-?)(\d+)\.(\d{2})$/.exec(texto);
  if (match === null) throw new Error(`valor fora do formato decimal: ${texto}`);
  const [, sinal = "", inteiro = "", fracao = ""] = match;
  const magnitude = Number(inteiro) * 100 + Number(fracao);
  return sinal === "-" && magnitude > 0 ? -magnitude : magnitude;
}

function chave(lancamento: ProvaLancamento): string {
  return `${lancamento.purchaseDate}|${lancamento.description}|${lancamento.amountCents}`;
}

function ordenar(lancamentos: readonly ProvaLancamento[]): ProvaLancamento[] {
  return [...lancamentos].sort((a, b) => chave(a).localeCompare(chave(b)));
}

function somaPorDia(lancamentos: readonly ProvaLancamento[]): Record<string, number> {
  const soma: Record<string, number> = {};
  for (const lancamento of lancamentos) {
    soma[lancamento.purchaseDate] = (soma[lancamento.purchaseDate] ?? 0) + lancamento.amountCents;
  }
  return soma;
}
