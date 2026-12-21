import { useState } from "react";
import { signInErrorMessage } from "@/domains/auth/utils/auth-message.util";
import { createSupabaseBrowserClient } from "@/infra/supabase";
import { MOCK_AUTH_ENABLED, MOCK_GOOGLE_EMAIL, setMockSession } from "@/shared/config/mock-auth.config";

export function useSignIn(onSignedIn: () => void, next = "/") {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function signInWithPassword(email: string, password: string): Promise<void> {
    setPending(true);
    setMessage(null);
    if (MOCK_AUTH_ENABLED) {
      setMockSession(email.trim());
      onSignedIn();
      return;
    }
    const { error } = await createSupabaseBrowserClient().auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) {
      setPending(false);
      setMessage(signInErrorMessage(error));
      return;
    }
    onSignedIn();
  }

  async function signInWithGoogle(): Promise<void> {
    setPending(true);
    setMessage(null);
    if (MOCK_AUTH_ENABLED) {
      setMockSession(MOCK_GOOGLE_EMAIL);
      onSignedIn();
      return;
    }
    const { error } = await createSupabaseBrowserClient().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: callbackUrl(window.location.origin, next) },
    });
    if (error) {
      setPending(false);
      setMessage(signInErrorMessage(error));
    }
  }

  return { pending, message, signInWithPassword, signInWithGoogle };
}

function callbackUrl(origin: string, next: string): string {
  const path = `${origin}/auth/callback`;
  return next === "/" ? path : `${path}?next=${encodeURIComponent(next)}`;
}
