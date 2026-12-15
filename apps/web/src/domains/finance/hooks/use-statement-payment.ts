import { useState } from "react";
import { createApiClient } from "@/infra/api-client";
import { API_URL } from "@/shared/config/app.config";

export interface StatementPaymentInput {
  cardId: string;
  periodStart: string;
  paidAt: string;
  // Null lets the API use the card's linked account, or mark the payment as unlinked (FS-41).
  accountId: string | null;
}

export type PaymentOutcome = { ok: true } | { ok: false; message: string };

const PAYMENT_FAILURE = "Não foi possível registrar o pagamento.";
const PAYMENT_MESSAGES: Record<number, string> = {
  409: "Esta fatura já foi paga.",
  422: "Não há valor a pagar neste ciclo.",
};

export function useStatementPayment(token: string | null) {
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function pay(input: StatementPaymentInput): Promise<PaymentOutcome> {
    setPending(true);
    const outcome = await payStatement(input, token);
    setPending(false);
    setMessage(outcome.ok ? "Pagamento registrado." : outcome.message);
    return outcome;
  }

  return { pay, message, pending };
}

// Paying a statement posts one outflow on the payment date (FS-29).
export async function payStatement(
  input: StatementPaymentInput,
  token: string | null,
  client = createApiClient(API_URL),
): Promise<PaymentOutcome> {
  if (token === null) return { ok: false, message: "Entre para registrar o pagamento." };
  try {
    const response = await client.cards[":id"].statements[":periodStart"].payment.$post(
      {
        param: { id: input.cardId, periodStart: input.periodStart },
        json: { account_id: input.accountId, paid_at: input.paidAt },
      },
      { headers: { Authorization: `Bearer ${token}` } },
    );
    if (!response.ok) return { ok: false, message: PAYMENT_MESSAGES[response.status] ?? PAYMENT_FAILURE };
    return { ok: true };
  } catch {
    return { ok: false, message: PAYMENT_FAILURE };
  }
}
