import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { ProfileMenu, toUserProfile } from "@/domains/auth";
import { AssistantLayer } from "@/domains/finance";
import { getServerSession } from "@/infra/supabase-server";
import { AppShell } from "@/shared/ui/app-shell/app-shell";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const session = await getServerSession();
  if (!session) redirect("/login");
  return (
    <AppShell
      userMenu={<ProfileMenu profile={toUserProfile(session.user)} />}
      assistant={<AssistantLayer token={session.access_token} />}
    >
      {children}
    </AppShell>
  );
}
