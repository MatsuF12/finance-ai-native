import Image from "next/image";
import type { ReactNode } from "react";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="auth-dark flex min-h-screen items-center justify-center p-2 md:p-4 lg:p-6">
      <div className="grid w-full max-w-[960px] grid-cols-1 gap-3 rounded-tile border border-white/10 bg-obsidian-bottom p-4 shadow-lift md:grid-cols-2 md:gap-4 md:rounded-4xl lg:gap-6 lg:p-6">
        <div className="flex min-w-0 flex-col">{children}</div>
        <div
          aria-hidden="true"
          className="cream-panel relative order-first h-36 overflow-hidden rounded-card md:order-none md:h-auto md:rounded-tile"
        >
          <Image
            src="/auth/login-cofre.webp"
            alt=""
            width={896}
            height={1200}
            priority
            loading="eager"
            className="absolute inset-0 h-full w-full object-cover"
          />
        </div>
      </div>
    </main>
  );
}
