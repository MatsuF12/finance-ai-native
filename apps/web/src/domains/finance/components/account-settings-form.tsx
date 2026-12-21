"use client";

import { useId, useState, type FormEvent } from "react";
import { BankSelect, type BankChange } from "@/domains/finance/components/bank-select";
import { updateAccount } from "@/domains/finance/hooks/use-account-writes";
import {
  ACCOUNT_TYPE_OPTIONS,
  settingsFormToBody,
  type AccountFormErrors,
  type AccountFormValues,
} from "@/domains/finance/utils/account-form.util";
import type { AccountDetail } from "@/domains/finance/types/finance-api.types";
import { Button } from "@/shared/ui/button";
import { FieldError } from "@/shared/ui/field-error";
import { SelectField } from "@/shared/ui/select-field";
import { TextField } from "@/shared/ui/text-field";

interface AccountSettingsFormProps {
  account: AccountDetail;
  token: string | null;
  onSaved: () => void;
}

export function AccountSettingsForm({ account, token, onSaved }: AccountSettingsFormProps) {
  const baseId = useId();
  const [values, setValues] = useState<AccountFormValues>({
    name: account.name,
    institution: account.institution ?? "",
    type: account.type,
    anchorBalance: "",
    anchorCutoffDate: "",
  });
  const [bankOption, setBankOption] = useState("");
  const [errors, setErrors] = useState<AccountFormErrors>({});
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  function handleBankChange(next: BankChange) {
    setBankOption(next.option);
    setValues((current) => ({ ...current, institution: next.name }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const outcome = settingsFormToBody(values);
    if (!outcome.ok) {
      setErrors(outcome.errors);
      setMessage("Revise os campos destacados.");
      return;
    }
    setErrors({});
    setPending(true);
    const result = await updateAccount(account.id, outcome.body, token);
    setPending(false);
    setMessage(result.ok ? "Conta salva." : result.message);
    if (result.ok) onSaved();
  }

  const nameId = `${baseId}-name`;
  const institutionId = `${baseId}-institution`;
  const typeId = `${baseId}-type`;
  return (
    <form onSubmit={handleSubmit} noValidate aria-label="Editar conta" className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <TextField
          id={nameId}
          label="Nome da conta"
          value={values.name}
          aria-invalid={errors.name !== undefined}
          aria-describedby={errors.name === undefined ? undefined : `${nameId}-error`}
          onChange={(event) => setValues((current) => ({ ...current, name: event.target.value }))}
        />
        <FieldError id={`${nameId}-error`} message={errors.name} />
      </div>
      <BankSelect
        id={institutionId}
        token={token}
        option={bankOption}
        name={values.institution}
        onChange={handleBankChange}
      />
      <SelectField
        id={typeId}
        label="Tipo de conta"
        value={values.type}
        onChange={(event) =>
          setValues((current) => ({ ...current, type: event.target.value as AccountFormValues["type"] }))
        }
      >
        {ACCOUNT_TYPE_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </SelectField>
      <p className="text-xs text-muted">O tipo é um rótulo no MVP e não muda o cálculo do saldo.</p>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>
          Salvar conta
        </Button>
        <p role="status" aria-live="polite" className="text-sm text-muted">
          {message}
        </p>
      </div>
    </form>
  );
}
