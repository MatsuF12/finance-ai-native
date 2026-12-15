"use client";

import { useState, type FormEvent } from "react";
import { useCreateAccount } from "@/domains/finance/hooks/use-create-account";

interface CreateAccountFormProps {
  token: string | null;
  onCreated: () => void;
}

// No parent field: a new account is always top level (FS-46).
export function CreateAccountForm({ token, onCreated }: CreateAccountFormProps) {
  const [name, setName] = useState("");
  const [institution, setInstitution] = useState("");
  const creation = useCreateAccount(token, onCreated);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const outcome = await creation.submit({ name, institution });
    if (outcome.ok) {
      setName("");
      setInstitution("");
    }
  }

  return (
    <form onSubmit={handleSubmit} aria-label="Nova conta">
      <h2>Nova conta</h2>
      <label>
        Nome da conta
        <input type="text" required value={name} onChange={(event) => setName(event.target.value)} />
      </label>
      <label>
        Instituição
        <input type="text" value={institution} onChange={(event) => setInstitution(event.target.value)} />
      </label>
      <button type="submit" disabled={creation.pending}>
        Cadastrar conta
      </button>
      {creation.message === null ? null : <p role="alert">{creation.message}</p>}
    </form>
  );
}
