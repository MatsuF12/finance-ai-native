"use client";

import { cn } from "@/shared/utils/cn.util";
import { useAppShell } from "@/shared/ui/app-shell/app-shell-context";
import { MoreSheet } from "@/shared/ui/app-shell/more-sheet";
import { MOBILE_TAB_ITEMS } from "@/shared/ui/app-shell/nav-items.config";
import { NavIcon } from "@/shared/ui/app-shell/nav-icon";
import { NavLink } from "@/shared/ui/app-shell/nav-link";

const TAB_CLASS = cn(
  "group flex min-w-0 flex-1 flex-col items-center gap-0.5 whitespace-nowrap",
  "text-[10px] font-medium text-on-charcoal-muted",
);
const ICON_CLASS = cn(
  "flex size-8 items-center justify-center rounded-full transition-colors",
  "group-aria-[current=page]:bg-white group-aria-[current=page]:text-primary",
  "group-aria-[expanded=true]:bg-white group-aria-[expanded=true]:text-primary",
);

export function BottomTabBar() {
  const { assistantOpen, openAssistant, setMoreOpen, moreOpen } = useAppShell();
  return (
    <>
      <nav
        aria-label="Navegação inferior"
        className="obsidian-surface fixed inset-x-4 bottom-4 z-30 mx-auto flex max-w-md justify-around rounded-full px-2 py-2 shadow-lift md:hidden"
      >
        {MOBILE_TAB_ITEMS.map((item) => (
          <NavLink key={item.href} href={item.href} className={cn(TAB_CLASS, "aria-[current=page]:text-on-charcoal")}>
            <span className={ICON_CLASS}>
              <NavIcon name={item.icon} />
            </span>
            <span className="truncate">{item.label}</span>
          </NavLink>
        ))}
        <button
          type="button"
          aria-expanded={assistantOpen}
          onClick={(event) => openAssistant(event.currentTarget)}
          className={cn(TAB_CLASS, "aria-expanded:text-on-charcoal")}
        >
          <span className={ICON_CLASS}>
            <NavIcon name="sparkle" />
          </span>
          <span className="truncate">Assistente</span>
        </button>
        <button
          type="button"
          aria-expanded={moreOpen}
          onClick={() => setMoreOpen(true)}
          className={cn(TAB_CLASS, "aria-expanded:text-on-charcoal")}
        >
          <span className={ICON_CLASS}>
            <MoreIcon />
          </span>
          <span className="truncate">Mais</span>
        </button>
      </nav>
      <MoreSheet />
    </>
  );
}

function MoreIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="size-4">
      <circle cx="5" cy="12" r="2" />
      <circle cx="12" cy="12" r="2" />
      <circle cx="19" cy="12" r="2" />
    </svg>
  );
}
