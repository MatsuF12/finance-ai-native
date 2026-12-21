import { useState } from "react";
import { resetPasswordErrorMessage } from "@/domains/auth/utils/auth-message.util";
import { createSupabaseBrowserClient } from "@/infra/supabase";
import { MOCK_AUTH_ENABLED } from "@/shared/config/mock-auth.config";

export function useResetPassword() {
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function savePassword(password: string): Promise<void> {
    if (MOCK_AUTH_ENABLED) {
      setDone(true);
      return;
    }
    setPending(true);
    setMessage(null);
    const supabase = createSupabaseBrowserClient();
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      setPending(false);
      setMessage(resetPasswordErrorMessage(error));
      return;
    }
    await supabase.auth.signOut();
    setPending(false);
    setDone(true);
  }

  return { pending, done, message, savePassword };
}
