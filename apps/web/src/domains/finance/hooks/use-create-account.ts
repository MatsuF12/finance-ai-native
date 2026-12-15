import { useState } from "react";
import { createApiClient } from "@/infra/api-client";
import { API_URL } from "@/shared/config/app.config";

export interface NewAccountInput {
  name: string;
  institution: string;
}

export type CreateAccountOutcome = { ok: true } | { ok: false; message: string };

// The account has no parent field: the API refuses unknown fields (FS-46).
export function useCreateAccount(token: string | null, onCreated: () => void) {
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(input: NewAccountInput): Promise<CreateAccountOutcome> {
    setPending(true);
    const outcome = await createAccount(input, token);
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
  input: NewAccountInput,
  token: string | null,
  client = createApiClient(API_URL),
): Promise<CreateAccountOutcome> {
  if (token === null) return { ok: false, message: "Entre para cadastrar uma conta." };
  const institution = input.institution.trim();
  try {
    const response = await client.accounts.$post(
      { json: { name: input.name, institution: institution === "" ? null : institution } },
      { headers: { Authorization: `Bearer ${token}` } },
    );
    if (!response.ok) return { ok: false, message: "Não foi possível cadastrar a conta." };
    return { ok: true };
  } catch {
    return { ok: false, message: "Não foi possível cadastrar a conta." };
  }
}
