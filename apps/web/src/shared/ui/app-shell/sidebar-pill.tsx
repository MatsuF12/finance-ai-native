import type { ReactNode } from "react";
import { cn } from "@/shared/utils/cn.util";
import { NAV_ITEMS } from "@/shared/ui/app-shell/nav-items.config";
import { NavIcon } from "@/shared/ui/app-shell/nav-icon";
import { NavLink } from "@/shared/ui/app-shell/nav-link";

interface SidebarPillProps {
  footer: ReactNode;
}

export function SidebarPill({ footer }: SidebarPillProps) {
  return (
    <aside
      aria-label="Menu principal"
      className={cn(
        "obsidian-surface sticky top-4 z-30 hidden h-[calc(100vh-2rem)] w-16 shrink-0 flex-col justify-between",
        "rounded-card py-5 shadow-lift md:flex",
        "xl:top-6 xl:h-[calc(100vh-3rem)] xl:w-56 xl:rounded-tile xl:p-4",
      )}
    >
      <nav aria-label="Principal" className="flex flex-col items-center gap-3 xl:items-stretch xl:gap-1">
        <div className="mb-2 flex items-center justify-center gap-2 xl:mb-3 xl:justify-start xl:px-1">
          <img src="/icon.svg" alt="" aria-hidden="true" className="size-8 shrink-0" />
          <span className="hidden truncate text-sm font-semibold text-on-charcoal xl:inline">Matsu Financial App</span>
        </div>
        {NAV_ITEMS.map((item) => (
          <NavLink
            key={item.href}
            href={item.href}
            label={item.label}
            className={cn(
              "flex size-11 items-center justify-center rounded-full text-on-charcoal-muted transition-colors",
              "hover:text-on-charcoal xl:h-auto xl:w-full xl:justify-start xl:gap-3 xl:px-2 xl:py-1.5",
              "aria-[current=page]:text-on-charcoal",
            )}
          >
            <span
              className={cn(
                "flex size-9 shrink-0 items-center justify-center rounded-full bg-white/10 transition-colors",
                "group-aria-[current=page]:bg-white group-aria-[current=page]:text-primary",
              )}
            >
              <NavIcon name={item.icon} className="size-5" />
            </span>
            <span className="hidden text-xs font-medium xl:inline">{item.label}</span>
          </NavLink>
        ))}
      </nav>
      <div className="flex flex-col items-center xl:items-stretch">{footer}</div>
    </aside>
  );
}
