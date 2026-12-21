"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { AuthNotice } from "@/domains/auth/components/auth-notice";
import { useSignIn } from "@/domains/auth/hooks/use-sign-in";
import { Button } from "@/shared/ui/button";
import { PasswordField } from "@/shared/ui/password-field";
import { TextField } from "@/shared/ui/text-field";
import { withBubbleTransition } from "@/shared/utils/bubble-navigation.util";

interface LoginFormProps {
  accessFailed: boolean;
  sessionExpired?: boolean;
  next?: string;
}

export function LoginForm({ accessFailed, sessionExpired = false, next = "/" }: LoginFormProps) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { pending, message, signInWithPassword, signInWithGoogle } = useSignIn(
    () => withBubbleTransition(formRef.current, pathnameOf(next), () => router.push(next)),
    next,
  );
  const notice = message ?? noticeFor(accessFailed, sessionExpired);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void signInWithPassword(email, password);
  }

  return (
    <section aria-labelledby="login-title" className="flex flex-col gap-3">
      <header className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <span className="flex items-center gap-2">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-sm bg-[linear-gradient(135deg,#f6c15a_0%,#e8963c_100%)] text-ink">
              <WalletMark />
            </span>
            <span className="font-headline text-base font-semibold tracking-tight">.FINANCE AI</span>
          </span>
          <span className="rounded-full border border-field-border bg-obsidian-card px-3 py-1 text-xs font-medium text-muted">
            Acesso seguro
          </span>
        </div>
        <div className="flex flex-col gap-1">
          <h1 id="login-title" className="page-title uppercase">
            Entrar na sua conta
          </h1>
          <p className="text-sm text-muted">Acesse seu painel financeiro com proteção multiusuário.</p>
        </div>
      </header>

      {notice ? <AuthNotice tone="error">{notice}</AuthNotice> : null}

      <div className="flex flex-col gap-3 rounded-tile border border-field-border bg-obsidian-card p-4">
        <form ref={formRef} onSubmit={handleSubmit} className="flex flex-col gap-3">
          <TextField
            label="Email"
            type="email"
            name="email"
            autoComplete="email"
            placeholder="voce@email.com"
            required
            missingMessage="Informe o e-mail."
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          <PasswordField
            label="Senha"
            name="password"
            autoComplete="current-password"
            required
            missingMessage="Informe a senha."
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          <Link href="/forgot-password" className="self-end text-sm font-medium text-primary hover:underline">
            Esqueci minha senha
          </Link>
          <Button type="submit" disabled={pending} className="amber-cta w-full">
            {pending ? (
              <>
                <span
                  aria-hidden="true"
                  className="size-4 animate-spin-ring rounded-full border-2 border-ink/25 border-t-ink"
                />
                Entrando…
              </>
            ) : (
              "Entrar"
            )}
          </Button>
        </form>

        <div className="flex items-center gap-3 text-xs text-muted" aria-hidden="true">
          <span className="h-px flex-1 bg-field-border" />
          ou
          <span className="h-px flex-1 bg-field-border" />
        </div>

        <Button
          variant="secondary"
          className="w-full border border-field-border"
          disabled={pending}
          onClick={() => void signInWithGoogle()}
        >
          <GoogleMark />
          Continuar com Google
        </Button>
      </div>
    </section>
  );
}

function WalletMark() {
  return (
    <svg
      className="size-5"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M19 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0 0 4h14a2 2 0 0 1 2 2v3" />
      <path d="M3 5v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-3" />
      <circle cx="16" cy="13" r="1.5" fill="currentColor" />
    </svg>
  );
}

function GoogleMark() {
  return (
    <svg className="size-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

function noticeFor(accessFailed: boolean, sessionExpired: boolean): string | null {
  if (sessionExpired) return "Sua sessão expirou. Entre de novo.";
  return accessFailed ? "Não foi possível concluir o acesso. Tente de novo." : null;
}

function pathnameOf(path: string): string {
  return path.split("?")[0] ?? path;
}
