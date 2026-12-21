import { ViewTransition, type ReactNode } from "react";
import { AppShellProvider } from "@/shared/ui/app-shell/app-shell-context";
import { BottomTabBar } from "@/shared/ui/app-shell/bottom-tab-bar";
import { SidebarPill } from "@/shared/ui/app-shell/sidebar-pill";

interface AppShellProps {
  children: ReactNode;
  userMenu: ReactNode;
  assistant?: ReactNode;
}

export function AppShell({ children, userMenu, assistant }: AppShellProps) {
  return (
    <AppShellProvider>
      <div className="flex min-h-screen gap-3 p-2 sm:p-3 md:gap-4 md:p-4 xl:gap-6 xl:p-6">
        <SidebarPill footer={userMenu} />
        <div className="glass-panel flex min-w-0 flex-1 flex-col rounded-tile md:rounded-panel lg:flex-row">
          <div className="flex min-w-0 flex-1 flex-col gap-4 p-4 pb-28 md:p-6 md:pb-6">
            <div className="flex justify-end md:hidden">{userMenu}</div>
            <ViewTransition default="page-fade">{children}</ViewTransition>
          </div>
          {assistant}
        </div>
      </div>
      <BottomTabBar />
    </AppShellProvider>
  );
}
