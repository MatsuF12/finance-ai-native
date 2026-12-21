"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { UserAvatar } from "@/domains/auth/components/user-avatar";
import { useSession } from "@/domains/auth/hooks/use-session";
import { useSignOut } from "@/domains/auth/hooks/use-sign-out";
import type { UserProfile } from "@/domains/auth/types/auth.types";
import { firstNameOf } from "@/domains/auth/utils/user-profile.util";
import { NavIcon } from "@/shared/ui/app-shell/nav-icon";
import { cn } from "@/shared/utils/cn.util";

interface ProfileMenuProps {
  profile: UserProfile;
}

export function ProfileMenu({ profile }: ProfileMenuProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const firstItemRef = useRef<HTMLAnchorElement>(null);
  const menuId = useId();
  const { pending, signOut } = useSignOut();
  useSession();

  const close = useCallback((returnFocus: boolean) => {
    setOpen(false);
    if (returnFocus) triggerRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!open) return;
    firstItemRef.current?.focus({ preventScroll: true });
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") close(true);
    }
    function handlePointerDown(event: PointerEvent) {
      if (rootRef.current !== null && !rootRef.current.contains(event.target as Node)) close(false);
    }
    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("pointerdown", handlePointerDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [open, close]);

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-label="Abrir menu do perfil"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((current) => !current)}
        className={cn(
          "flex items-center gap-2 rounded-full transition-transform active:scale-95",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
          "xl:w-full xl:px-2 xl:py-1.5",
        )}
      >
        <UserAvatar name={profile.name} />
        <span className="hidden truncate text-sm font-medium text-on-charcoal xl:inline">
          {firstNameOf(profile.name)}
        </span>
      </button>

      {open ? (
        <>
          <div aria-hidden="true" onClick={() => close(true)} className="fixed inset-0 z-40 bg-ink/40 md:hidden" />
          <div
            id={menuId}
            role="dialog"
            aria-label="Minha conta"
            className={cn(
              "fixed inset-x-0 bottom-0 z-50 flex flex-col gap-2 rounded-t-tile bg-surface-raised p-5 shadow-lift",
              "animate-sheet-rise",
              "md:absolute md:bottom-0 md:left-full md:inset-x-auto md:ml-3 md:w-60 md:rounded-card md:p-4",
              "md:animate-panel-in",
            )}
          >
            <div aria-hidden="true" className="mx-auto mb-1 h-1 w-10 rounded-full bg-black/15 md:hidden" />
            <div className="flex items-center gap-3 pb-1">
              <UserAvatar name={profile.name} />
              <div className="flex min-w-0 flex-col">
                <p className="truncate text-base font-semibold">{profile.name}</p>
                <p className="truncate text-sm text-muted">{profile.email}</p>
              </div>
            </div>
            <Link
              ref={firstItemRef}
              href="/profile"
              onClick={() => close(false)}
              className={cn(MENU_ITEM_CLASS, "text-ink")}
            >
              <span className={ICON_CLASS}>
                <NavIcon name="user" className="size-4" />
              </span>
              Meu perfil
            </Link>
            <div role="separator" className="h-px bg-black/10" />
            <button
              type="button"
              disabled={pending}
              onClick={() => void signOut()}
              className={cn(MENU_ITEM_CLASS, "text-danger disabled:opacity-50")}
            >
              <span className={cn(ICON_CLASS, "bg-danger-soft")}>
                <NavIcon name="logout" className="size-4" />
              </span>
              {pending ? "Saindo…" : "Sair"}
            </button>
          </div>
        </>
      ) : null}
    </div>
  );
}

const MENU_ITEM_CLASS =
  "flex h-11 items-center gap-3 rounded-card px-2 text-left text-sm font-medium transition-colors hover:bg-surface";

const ICON_CLASS = "flex size-9 shrink-0 items-center justify-center rounded-full bg-surface";
