import { useState } from "react";
import { forgotPasswordErrorMessage } from "@/domains/auth/utils/auth-message.util";
import { createSupabaseBrowserClient } from "@/infra/supabase";
import { MOCK_AUTH_ENABLED } from "@/shared/config/mock-auth.config";

export function useForgotPassword() {
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function requestLink(email: string): Promise<void> {
    if (MOCK_AUTH_ENABLED) {
      setSent(true);
      return;
    }
    setPending(true);
    setMessage(null);
    const { error } = await createSupabaseBrowserClient().auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
    });
    setPending(false);
    if (error) {
      setMessage(forgotPasswordErrorMessage(error));
      return;
    }
    setSent(true);
  }

  return { pending, sent, message, requestLink };
}
