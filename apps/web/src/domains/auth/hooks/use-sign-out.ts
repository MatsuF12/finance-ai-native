import { useRouter } from "next/navigation";
import { useState } from "react";
import { createSupabaseBrowserClient } from "@/infra/supabase";
import { clearMockSession, MOCK_AUTH_ENABLED } from "@/shared/config/mock-auth.config";

export function useSignOut() {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function signOut(): Promise<void> {
    setPending(true);
    if (MOCK_AUTH_ENABLED) clearMockSession();
    else await createSupabaseBrowserClient().auth.signOut();
    router.replace("/login");
  }

  return { pending, signOut };
}
