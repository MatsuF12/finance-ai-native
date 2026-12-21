import { useState } from "react";
import { createApiClient } from "@/infra/api-client";
import { API_URL } from "@/shared/config/app.config";
import { notifyAccountsChanged } from "@/domains/finance/hooks/use-accounts";
import { bearer } from "@/domains/finance/utils/remote-read.util";
import type { NewAccountBody } from "@/domains/finance/types/finance-api.types";

export type CreateAccountOutcome = { ok: true } | { ok: false; message: string };

export function useCreateAccount(token: string | null, onCreated: () => void) {
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(body: NewAccountBody): Promise<CreateAccountOutcome> {
    setPending(true);
    const outcome = await createAccount(body, token);
    setPending(false);
    if (!outcome.ok) {
      setMessage(outcome.message);
      return outcome;
    }
    setMessage(null);
    onCreated();
    return outcome;
  }

  return { submit, message, pending };
}

export async function createAccount(
  body: NewAccountBody,
  token: string | null,
  client = createApiClient(API_URL),
): Promise<CreateAccountOutcome> {
  if (token === null) return { ok: false, message: "Entre para cadastrar uma conta." };
  try {
    const response = await client.accounts.$post({ json: body }, { headers: bearer(token) });
    if (!response.ok) return { ok: false, message: "Não foi possível cadastrar a conta." };
    notifyAccountsChanged();
    return { ok: true };
  } catch {
    return { ok: false, message: "Não foi possível cadastrar a conta." };
  }
}
