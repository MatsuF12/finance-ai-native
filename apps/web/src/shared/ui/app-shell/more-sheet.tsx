"use client";

import Link from "next/link";
import { useCallback } from "react";
import { useAppShell } from "@/shared/ui/app-shell/app-shell-context";
import { MORE_ITEMS } from "@/shared/ui/app-shell/nav-items.config";
import { NavIcon } from "@/shared/ui/app-shell/nav-icon";
import { Sheet } from "@/shared/ui/sheet";

export function MoreSheet() {
  const { moreOpen, setMoreOpen } = useAppShell();
  const close = useCallback(() => setMoreOpen(false), [setMoreOpen]);
  return (
    <Sheet open={moreOpen} title="Mais" onClose={close}>
      <ul className="flex flex-col gap-1">
        {MORE_ITEMS.map((item) => (
          <li key={item.href}>
            <Link
              href={item.href}
              onClick={close}
              className="flex items-center gap-3 rounded-card px-3 py-3 text-sm font-medium hover:bg-black/5"
            >
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-black/5">
                <NavIcon name={item.icon} />
              </span>
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}
