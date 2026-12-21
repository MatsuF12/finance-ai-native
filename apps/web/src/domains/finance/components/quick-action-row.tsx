import Link from "next/link";
import type { NavIconName } from "@/shared/ui/app-shell/nav-items.config";
import { cn } from "@/shared/utils/cn.util";
import { NavIcon } from "@/shared/ui/app-shell/nav-icon";

export function QuickActionRow() {
  return (
    <nav aria-label="Ações rápidas" className="flex gap-3 overflow-x-auto pb-1">
      {QUICK_ACTIONS.map((action) => (
        <Link key={action.href} href={action.href} className={ACTION_CLASS}>
          <span className="flex size-10 items-center justify-center rounded-full bg-black/5">
            <NavIcon name={action.icon} className="size-5" />
          </span>
          {action.label}
        </Link>
      ))}
    </nav>
  );
}

const ACTION_CLASS = cn(
  "flex shrink-0 flex-col items-center gap-2 rounded-card bg-surface-raised px-4 py-3 text-xs font-medium shadow-soft",
  "transition-transform hover:-translate-y-0.5 active:scale-95 motion-reduce:transform-none",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
);

const QUICK_ACTIONS: readonly { href: string; label: string; icon: NavIconName }[] = [
  { href: "/transactions?novo=1", label: "Lançar", icon: "plus" },
  { href: "/imports", label: "Importar", icon: "upload" },
  { href: "/cards", label: "Cartões", icon: "card" },
  { href: "/accounts", label: "Contas", icon: "bank" },
];
