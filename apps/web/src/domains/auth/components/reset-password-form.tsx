"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { AuthNotice } from "@/domains/auth/components/auth-notice";
import { useResetPassword } from "@/domains/auth/hooks/use-reset-password";
import { checkPassword, isPasswordValid, PASSWORD_MIN_LENGTH } from "@/domains/auth/utils/password-rule.util";
import { Button } from "@/shared/ui/button";
import { PasswordField } from "@/shared/ui/password-field";
import { cn } from "@/shared/utils/cn.util";

export function ResetPasswordForm() {
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const { pending, done, message, savePassword } = useResetPassword();
  const checks = checkPassword(password);
  const mismatch = confirmation !== "" && confirmation !== password;
  const canSubmit = isPasswordValid(password) && password === confirmation && !pending;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (canSubmit) void savePassword(password);
  }

  if (done) {
    return (
      <section aria-labelledby="reset-title" className="flex flex-col gap-6">
        <h1 id="reset-title" className="page-title">
          Senha atualizada.
        </h1>
        <AuthNotice tone="success">Entre com a nova senha para continuar.</AuthNotice>
        <Link href="/login" className={cn(LINK_BUTTON_CLASSES, "w-full")}>
          Entrar
        </Link>
      </section>
    );
  }

  return (
    <section aria-labelledby="reset-title" className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 id="reset-title" className="page-title">
          Crie uma nova senha
        </h1>
        <p className="text-sm text-muted">Escolha uma senha que você não use em outro site.</p>
      </header>

      {message ? <AuthNotice tone="error">{message}</AuthNotice> : null}

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <PasswordField
          label="Nova senha"
          name="password"
          autoComplete="new-password"
          required
          missingMessage="Informe a nova senha."
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          aria-describedby="reset-password-hint"
        />
        <p id="reset-password-hint" className="-mt-2 text-sm text-muted">
          Use pelo menos {PASSWORD_MIN_LENGTH} caracteres, com uma letra e um número, para salvar a nova senha.
        </p>
        <ul aria-label="Requisitos da senha" className="flex flex-col gap-1 text-sm">
          {PASSWORD_RULES.map((rule) => (
            <li key={rule.key} className={cn(checks[rule.key] ? "text-success" : "text-muted")}>
              <span aria-hidden="true">{checks[rule.key] ? "✓ " : "• "}</span>
              {rule.label}
            </li>
          ))}
        </ul>
        <PasswordField
          label="Confirmar nova senha"
          name="confirmation"
          autoComplete="new-password"
          required
          missingMessage="Confirme a nova senha."
          value={confirmation}
          onChange={(event) => setConfirmation(event.target.value)}
          aria-invalid={mismatch}
          aria-describedby={mismatch ? "reset-mismatch" : undefined}
        />
        {mismatch ? (
          <p id="reset-mismatch" className="-mt-2 text-sm text-danger">
            As senhas não coincidem.
          </p>
        ) : null}
        <Button type="submit" disabled={!canSubmit} className="amber-cta w-full">
          {pending ? "Salvando…" : "Salvar nova senha"}
        </Button>
      </form>
    </section>
  );
}

const LINK_BUTTON_CLASSES = cn(
  "inline-flex items-center justify-center rounded-full bg-accent px-5 py-2.5",
  "text-sm font-semibold text-on-accent shadow-soft",
);

const PASSWORD_RULES = [
  { key: "minLength", label: `Pelo menos ${PASSWORD_MIN_LENGTH} caracteres` },
  { key: "letter", label: "Pelo menos uma letra" },
  { key: "number", label: "Pelo menos um número" },
] as const;
