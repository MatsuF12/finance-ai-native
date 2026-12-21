"use client";

import { useId, useState, type FormEvent } from "react";
import { BankSelect, type BankChange } from "@/domains/finance/components/bank-select";
import { useCreateAccount } from "@/domains/finance/hooks/use-create-account";
import {
  ACCOUNT_TYPE_OPTIONS,
  EMPTY_ACCOUNT_FORM,
  accountFormToCreateBody,
  type AccountFormErrors,
  type AccountFormValues,
} from "@/domains/finance/utils/account-form.util";
import { Button } from "@/shared/ui/button";
import { FieldError } from "@/shared/ui/field-error";
import { SelectField } from "@/shared/ui/select-field";
import { TextField } from "@/shared/ui/text-field";

interface CreateAccountFormProps {
  token: string | null;
  onCreated: () => void;
  onCancel?: () => void;
}

export function CreateAccountForm({ token, onCreated, onCancel }: CreateAccountFormProps) {
  const baseId = useId();
  const [values, setValues] = useState<AccountFormValues>(EMPTY_ACCOUNT_FORM);
  const [errors, setErrors] = useState<AccountFormErrors>({});
  const creation = useCreateAccount(token, onCreated);
  const [bankOption, setBankOption] = useState("");

  function handleBankChange(next: BankChange) {
    setBankOption(next.option);
    update("institution", next.name);
  }

  function update<K extends keyof AccountFormValues>(field: K, value: AccountFormValues[K]) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const outcome = accountFormToCreateBody(values);
    if (!outcome.ok) {
      setErrors(outcome.errors);
      return;
    }
    setErrors({});
    const result = await creation.submit(outcome.body);
    if (result.ok) {
      setValues(EMPTY_ACCOUNT_FORM);
      setBankOption("");
    }
  }

  const idOf = (field: string) => `${baseId}-${field}`;
  const errorIdOf = (field: keyof AccountFormValues) => `${idOf(field)}-error`;
  const describedBy = (field: keyof AccountFormValues) => (errors[field] === undefined ? undefined : errorIdOf(field));

  return (
    <form onSubmit={handleSubmit} noValidate aria-label="Nova conta" className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold">Nova conta</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <TextField
            id={idOf("name")}
            label="Nome da conta"
            value={values.name}
            aria-invalid={errors.name !== undefined}
            aria-describedby={describedBy("name")}
            onChange={(event) => update("name", event.target.value)}
          />
          <FieldError id={errorIdOf("name")} message={errors.name} />
        </div>
        <BankSelect
          id={idOf("institution")}
          token={token}
          option={bankOption}
          name={values.institution}
          onChange={handleBankChange}
        />
        <SelectField
          id={idOf("type")}
          label="Tipo de conta"
          value={values.type}
          onChange={(event) => update("type", event.target.value as AccountFormValues["type"])}
        >
          {ACCOUNT_TYPE_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </SelectField>
        <div className="grid gap-4">
          <div className="flex flex-col gap-1.5">
            <TextField
              id={idOf("anchorBalance")}
              label="Saldo inicial (opcional)"
              inputMode="decimal"
              placeholder="4.000,00"
              value={values.anchorBalance}
              aria-invalid={errors.anchorBalance !== undefined}
              aria-describedby={describedBy("anchorBalance")}
              onChange={(event) => update("anchorBalance", event.target.value)}
            />
            <FieldError id={errorIdOf("anchorBalance")} message={errors.anchorBalance} />
          </div>
          <div className="flex flex-col gap-1.5">
            <TextField
              id={idOf("anchorCutoffDate")}
              label="Data do saldo inicial"
              type="date"
              value={values.anchorCutoffDate}
              aria-invalid={errors.anchorCutoffDate !== undefined}
              aria-describedby={describedBy("anchorCutoffDate")}
              onChange={(event) => update("anchorCutoffDate", event.target.value)}
            />
            <FieldError id={errorIdOf("anchorCutoffDate")} message={errors.anchorCutoffDate} />
          </div>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        {onCancel ? (
          <Button variant="secondary" onClick={onCancel} disabled={creation.pending}>
            Cancelar
          </Button>
        ) : null}
        <Button type="submit" disabled={creation.pending}>
          Cadastrar conta
        </Button>
        <p role="status" aria-live="polite" className="text-sm text-muted">
          {creation.message}
        </p>
      </div>
    </form>
  );
}
