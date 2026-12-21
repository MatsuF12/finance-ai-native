import { LoginForm, resolveNextPath } from "@/domains/auth";
import { SESSION_EXPIRED_REASON } from "@/shared/config/app.config";

interface LoginPageProps {
  searchParams: Promise<{ erro?: string; motivo?: string; next?: string }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const { erro, motivo, next } = await searchParams;
  return (
    <LoginForm
      accessFailed={erro === "acesso"}
      sessionExpired={motivo === SESSION_EXPIRED_REASON}
      next={resolveNextPath(next ?? null)}
    />
  );
}
