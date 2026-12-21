import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { createSupabaseBrowserClient } from "@/infra/supabase";
import { MOCK_AUTH_ENABLED } from "@/shared/config/mock-auth.config";

export function useSession(): void {
  const router = useRouter();

  useEffect(() => {
    if (MOCK_AUTH_ENABLED) return;
    const { data } = createSupabaseBrowserClient().auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") router.replace("/login");
    });
    return () => data.subscription.unsubscribe();
  }, [router]);
}
