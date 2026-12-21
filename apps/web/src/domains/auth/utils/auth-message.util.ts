export interface AuthErrorLike {
  name?: string;
  code?: string;
  status?: number;
}

export function signInErrorMessage(error: AuthErrorLike): string {
  if (error.code === "invalid_credentials") return "Email ou senha incorretos.";
  if (isRateLimited(error)) return RATE_LIMIT_MESSAGE;
  return "Não foi possível entrar agora. Tente de novo.";
}

export function forgotPasswordErrorMessage(error: AuthErrorLike): string {
  if (isRateLimited(error)) return RATE_LIMIT_MESSAGE;
  return "Não foi possível enviar agora. Tente de novo em instantes.";
}

export function resetPasswordErrorMessage(error: AuthErrorLike): string {
  if (isExpiredLink(error)) return "Este link expirou. Solicite um novo.";
  if (error.code === "same_password") return "Escolha uma senha diferente da anterior.";
  return "Não foi possível salvar a nova senha. Tente de novo.";
}

function isRateLimited(error: AuthErrorLike): boolean {
  return error.status === 429 || RATE_LIMIT_CODES.includes(error.code ?? "");
}

function isExpiredLink(error: AuthErrorLike): boolean {
  return error.name === "AuthSessionMissingError" || EXPIRED_LINK_CODES.includes(error.code ?? "");
}

const RATE_LIMIT_MESSAGE = "Muitas tentativas. Tente de novo em alguns minutos.";

const RATE_LIMIT_CODES: readonly string[] = ["over_request_rate_limit", "over_email_send_rate_limit"];

const EXPIRED_LINK_CODES: readonly string[] = ["session_not_found", "session_expired", "otp_expired"];
