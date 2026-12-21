"use client";

import { useId, useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/shared/ui/button";
import { FieldError } from "@/shared/ui/field-error";
import { SelectField } from "@/shared/ui/select-field";
import { TextField } from "@/shared/ui/text-field";
import type { AccountItem } from "@/domains/finance/types/finance-api.types";
import type { WriteOutcome } from "@/domains/finance/hooks/use-write-outcome";
import { decimalToCents } from "@/domains/finance/utils/format.util";
import { formatMoney } from "@/shared/utils/format.util";
import {
  CARD_NAME_MAX_LENGTH,
  cardFormToBody,
  type CardFormErrors,
  type CardFormField,
  type CardFormValues,
} from "@/domains/finance/utils/card-form.util";
import type { CardBody } from "@/domains/finance/types/finance-api.types";

interface CardFormProps {
  initialValues: CardFormValues;
  accounts: AccountItem[];
  submitLabel: string;
  onSubmit: (body: CardBody) => Promise<WriteOutcome>;
  onSaved: () => void;
}

export function CardForm({ initialValues, accounts, submitLabel, onSubmit, onSaved }: CardFormProps) {
  const baseId = useId();
  const [values, setValues] = useState(() => ({
    ...initialValues,
    actualLimit: limitToInput(initialValues.actualLimit),
    configuredLimit: limitToInput(initialValues.configuredLimit),
  }));
  const [errors, setErrors] = useState<CardFormErrors>({});
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  function update(field: CardFormField, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const outcome = cardFormToBody(values);
    if (!outcome.ok) {
      setErrors(outcome.errors);
      setMessage("Revise os campos destacados.");
      return;
    }
    setErrors({});
    setPending(true);
    const result = await onSubmit(outcome.body);
    setPending(false);
    setMessage(result.ok ? "Cartão salvo." : result.message);
    if (result.ok) onSaved();
  }

  const idOf = (field: CardFormField) => `${baseId}-${field}`;
  const errorIdOf = (field: CardFormField) => `${baseId}-${field}-error`;
  const describedBy = (field: CardFormField) => (errors[field] === undefined ? undefined : errorIdOf(field));
  const invalid = (field: CardFormField) => errors[field] !== undefined;

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5" aria-label={submitLabel}>
      <fieldset className="flex flex-col gap-4">
        <legend className="mb-1 text-sm font-semibold">Dados do cartão</legend>
        <div className="flex flex-col gap-1.5">
          <TextField
            id={idOf("name")}
            label="Nome do cartão"
            value={values.name}
            maxLength={CARD_NAME_MAX_LENGTH}
            aria-invalid={invalid("name")}
            aria-describedby={describedBy("name")}
            onChange={(event) => update("name", event.target.value)}
          />
          <span className="text-xs text-muted">
            {values.name.length} / {CARD_NAME_MAX_LENGTH}
          </span>
          <FieldError id={errorIdOf("name")} message={errors.name} />
        </div>
        <FieldPair>
          <TextField
            id={idOf("issuer")}
            label="Emissor (opcional)"
            value={values.issuer}
            onChange={(event) => update("issuer", event.target.value)}
          />
          <TextField
            id={idOf("brand")}
            label="Bandeira (opcional)"
            value={values.brand}
            onChange={(event) => update("brand", event.target.value)}
          />
        </FieldPair>
        <SelectField
          id={idOf("accountId")}
          label="Conta que paga a fatura"
          value={values.accountId}
          onChange={(event) => update("accountId", event.target.value)}
        >
          <option value="">Sem conta vinculada</option>
          {accounts.map((account) => (
            <option key={account.id} value={account.id}>
              {account.name}
            </option>
          ))}
        </SelectField>
      </fieldset>

      <fieldset className="flex flex-col gap-4">
        <legend className="mb-1 text-sm font-semibold">Fechamento e vencimento</legend>
        <FieldPair>
          <DaySelect
            id={idOf("closingDay")}
            label="Dia de fechamento"
            value={values.closingDay}
            invalid={invalid("closingDay")}
            describedBy={describedBy("closingDay")}
            onChange={(value) => update("closingDay", value)}
            error={errors.closingDay}
            errorId={errorIdOf("closingDay")}
          />
          <DaySelect
            id={idOf("dueDay")}
            label="Dia de vencimento"
            value={values.dueDay}
            invalid={invalid("dueDay")}
            describedBy={describedBy("dueDay")}
            onChange={(value) => update("dueDay", value)}
            error={errors.dueDay}
            errorId={errorIdOf("dueDay")}
          />
        </FieldPair>
        <DayField
          id={idOf("paymentDay")}
          label="Dia de pagamento (opcional)"
          value={values.paymentDay}
          invalid={invalid("paymentDay")}
          describedBy={describedBy("paymentDay")}
          onChange={(value) => update("paymentDay", value)}
          error={errors.paymentDay}
          errorId={errorIdOf("paymentDay")}
        />
      </fieldset>

      <fieldset className="flex flex-col gap-4">
        <legend className="mb-1 text-sm font-semibold">Limites (informativos)</legend>
        <p className="text-xs text-muted">Os limites são apenas informativos e nunca bloqueiam lançamentos.</p>
        <FieldPair>
          <AmountField
            id={idOf("actualLimit")}
            label="Limite real (informativo)"
            value={values.actualLimit}
            invalid={invalid("actualLimit")}
            describedBy={describedBy("actualLimit")}
            onChange={(value) => update("actualLimit", value)}
            error={errors.actualLimit}
            errorId={errorIdOf("actualLimit")}
          />
          <AmountField
            id={idOf("configuredLimit")}
            label="Limite configurado (informativo)"
            value={values.configuredLimit}
            invalid={invalid("configuredLimit")}
            describedBy={describedBy("configuredLimit")}
            onChange={(value) => update("configuredLimit", value)}
            error={errors.configuredLimit}
            errorId={errorIdOf("configuredLimit")}
          />
        </FieldPair>
      </fieldset>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>
          {submitLabel}
        </Button>
        <p role="status" aria-live="polite" className="text-sm text-muted">
          {message}
        </p>
      </div>
    </form>
  );
}

function FieldPair({ children }: { children: ReactNode }) {
  return <div className="grid gap-4 sm:grid-cols-2">{children}</div>;
}

interface DayFieldProps {
  id: string;
  label: string;
  value: string;
  invalid: boolean;
  describedBy: string | undefined;
  error: string | undefined;
  errorId: string;
  onChange: (value: string) => void;
}

const DAY_OPTIONS = Array.from({ length: 31 }, (_, index) => index + 1);

function DaySelect({ id, label, value, invalid, describedBy, error, errorId, onChange }: DayFieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <SelectField
        id={id}
        label={label}
        value={value}
        aria-invalid={invalid}
        aria-describedby={describedBy}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="" disabled>
          Selecione um dia
        </option>
        {DAY_OPTIONS.map((day) => (
          <option key={day} value={String(day)}>
            {day}
          </option>
        ))}
      </SelectField>
      <FieldError id={errorId} message={error} />
    </div>
  );
}

function DayField({ id, label, value, invalid, describedBy, error, errorId, onChange }: DayFieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <TextField
        id={id}
        label={label}
        inputMode="numeric"
        value={value}
        aria-invalid={invalid}
        aria-describedby={describedBy}
        onChange={(event) => onChange(event.target.value)}
      />
      <FieldError id={errorId} message={error} />
    </div>
  );
}

interface AmountFieldProps extends Omit<DayFieldProps, "onChange"> {
  onChange: (value: string) => void;
}

function AmountField({ id, label, value, invalid, describedBy, error, errorId, onChange }: AmountFieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <TextField
        id={id}
        label={label}
        inputMode="decimal"
        placeholder="5.000,00"
        value={value}
        aria-invalid={invalid}
        aria-describedby={describedBy}
        onChange={(event) => onChange(maskAmount(event.target.value))}
      />
      <FieldError id={errorId} message={error} />
    </div>
  );
}

function maskAmount(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, 14);
  return digits === "" ? "" : formatMoney(Number(digits)).replace("R$ ", "");
}

function limitToInput(decimal: string): string {
  return decimal === "" ? "" : formatMoney(decimalToCents(decimal)).replace("R$ ", "");
}
