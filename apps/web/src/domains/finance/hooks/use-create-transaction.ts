import { createApiClient } from "@/infra/api-client";
import { API_URL } from "@/shared/config/app.config";
import type { NewTransactionBody } from "@/domains/finance/types/finance-api.types";
import { bearer } from "@/domains/finance/utils/remote-read.util";

export type CreateTransactionOutcome = { ok: true } | { ok: false; message: string; status: number | null };

export async function createTransaction(
  body: NewTransactionBody,
  token: string | null,
  client = createApiClient(API_URL),
): Promise<CreateTransactionOutcome> {
  if (token === null) return { ok: false, message: "Entre para lançar uma compra.", status: null };
  try {
    const response = await client.transactions.$post({ json: body }, { headers: bearer(token) });
    if (!response.ok)
      return { ok: false, message: CREATE_MESSAGES[response.status] ?? SAVE_FAILURE, status: response.status };
    return { ok: true };
  } catch {
    return { ok: false, message: SAVE_FAILURE, status: null };
  }
}

const SAVE_FAILURE = "Não foi possível salvar o lançamento.";
const CREATE_MESSAGES: Record<number, string> = {
  404: "Conta ou cartão não encontrado.",
  409: "Este compromisso já foi lançado. A lista será atualizada.",
  422: "A data não bate com o ciclo da fatura deste cartão.",
};
