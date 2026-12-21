"use client";

import { useEffect, useState } from "react";
import { createApiClient, fetchBanks, type BankOption } from "@/infra/api-client";
import { API_URL } from "@/shared/config/app.config";
import { Button } from "@/shared/ui/button";
import { SelectField } from "@/shared/ui/select-field";
import { TextField } from "@/shared/ui/text-field";

export const BANK_OTHER_OPTION = "outro";
const BANK_LABEL = "Banco (rótulo opcional)";

export interface BankChange {
  option: string;
  name: string;
}

export type BankListState = { status: "loading" } | { status: "error" } | { status: "ready"; banks: BankOption[] };

export function resolveBankChange(banks: BankOption[], name: string): BankChange {
  const bank = banks.find((item) => item.name === name);
  return bank ? { option: bank.id, name: bank.name } : { option: BANK_OTHER_OPTION, name };
}

interface BankSelectProps {
  id: string;
  token: string | null;
  option: string;
  name: string;
  onChange: (next: BankChange) => void;
}

export function BankSelect({ id, token, option, name, onChange }: BankSelectProps) {
  const [state, setState] = useState<BankListState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    fetchBanks(createApiClient(API_URL), token).then(
      (banks) => {
        if (active) setState({ status: "ready", banks });
      },
      () => {
        if (active) setState({ status: "error" });
      },
    );
    return () => {
      active = false;
    };
  }, [token, attempt]);

  useEffect(() => {
    if (state.status !== "ready" || option !== "" || name === "") return;
    onChange(resolveBankChange(state.banks, name));
  }, [state, option, name, onChange]);

  function retry() {
    setState({ status: "loading" });
    setAttempt((current) => current + 1);
  }

  return <BankSelectView id={id} option={option} name={name} state={state} onChange={onChange} onRetry={retry} />;
}

interface BankSelectViewProps extends Omit<BankSelectProps, "token"> {
  state: BankListState;
  onRetry: () => void;
}

export function BankSelectView({ id, option, name, state, onChange, onRetry }: BankSelectViewProps) {
  if (state.status === "error") {
    return (
      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">{BANK_LABEL}</span>
        <p role="alert" className="text-sm text-danger">
          Não foi possível carregar os bancos. Tente novamente.
        </p>
        <Button variant="secondary" onClick={onRetry} className="self-start">
          Tentar de novo
        </Button>
      </div>
    );
  }

  if (state.status === "loading") {
    return (
      <SelectField id={id} label={BANK_LABEL} value="" disabled onChange={() => undefined}>
        <option value="">Carregando bancos...</option>
      </SelectField>
    );
  }

  const { banks } = state;

  function handleSelect(value: string) {
    if (value === BANK_OTHER_OPTION) {
      onChange({ option: BANK_OTHER_OPTION, name: "" });
      return;
    }
    const bank = banks.find((item) => item.id === value);
    onChange({ option: value, name: bank?.name ?? "" });
  }

  return (
    <div className="flex flex-col gap-4">
      <SelectField
        id={id}
        label={BANK_LABEL}
        value={option}
        onChange={(event) => handleSelect(event.target.value)}
      >
        <option value="" disabled>
          Escolha um banco
        </option>
        {banks.map((bank) => (
          <option key={bank.id} value={bank.id}>
            {bank.name}
          </option>
        ))}
        <option value={BANK_OTHER_OPTION}>Outro</option>
      </SelectField>
      {option === BANK_OTHER_OPTION && (
        <TextField
          id={`${id}-other`}
          label="Nome do banco"
          value={name}
          onChange={(event) => onChange({ option: BANK_OTHER_OPTION, name: event.target.value })}
        />
      )}
    </div>
  );
}
