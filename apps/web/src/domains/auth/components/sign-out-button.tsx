"use client";

import { useSignOut } from "@/domains/auth/hooks/use-sign-out";
import { cn } from "@/shared/utils/cn.util";

export function SignOutButton({ className }: { className?: string }) {
  const { pending, signOut } = useSignOut();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => void signOut()}
      className={cn(
        "inline-flex items-center justify-center rounded-full border border-danger px-5 py-2.5",
        "text-sm font-semibold text-danger transition-colors hover:bg-danger-soft disabled:opacity-50",
        className,
      )}
    >
      {pending ? "Saindo…" : "Sair"}
    </button>
  );
}
