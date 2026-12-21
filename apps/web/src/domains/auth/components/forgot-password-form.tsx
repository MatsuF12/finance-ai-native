"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { AuthNotice } from "@/domains/auth/components/auth-notice";
import { useForgotPassword } from "@/domains/auth/hooks/use-forgot-password";
import { Button } from "@/shared/ui/button";
import { TextField } from "@/shared/ui/text-field";

interface ForgotPasswordFormProps {
  expired: boolean;
}

export function ForgotPasswordForm({ expired }: ForgotPasswordFormProps) {
  const [email, setEmail] = useState("");
  const { pending, sent, message, requestLink } = useForgotPassword();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void requestLink(email);
  }

  return (
    <section aria-labelledby="forgot-title" className="flex flex-col gap-6">
      <Link href="/login" className="self-start text-sm font-medium text-primary hover:underline">
        Voltar para entrar
      </Link>
      <header className="flex flex-col gap-2">
        <h1 id="forgot-title" className="font-headline text-2xl font-bold tracking-tight md:text-3xl">
          Esqueci minha senha
        </h1>
        <p className="text-sm text-muted">
          Informe seu email. Se ele estiver cadastrado, enviamos um link para criar uma nova senha.
        </p>
      </header>

      {expired ? <AuthNotice tone="warning">Este link expirou. Solicite um novo.</AuthNotice> : null}
      {sent ? (
        <AuthNotice tone="success">
          Se o email existir, enviamos um link. Verifique sua caixa de entrada e a pasta de spam.
        </AuthNotice>
      ) : null}
      {message ? <AuthNotice tone="error">{message}</AuthNotice> : null}

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <TextField
          label="Email"
          type="email"
          name="email"
          autoComplete="email"
          placeholder="voce@email.com"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <Button type="submit" disabled={pending} className="amber-cta w-full">
          {pending ? "Enviando…" : "Enviar link"}
        </Button>
      </form>
    </section>
  );
}
