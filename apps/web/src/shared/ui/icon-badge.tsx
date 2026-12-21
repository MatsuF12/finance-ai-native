import type { NavIconName } from "@/shared/ui/app-shell/nav-items.config";
import { NavIcon } from "@/shared/ui/app-shell/nav-icon";
import { cn } from "@/shared/utils/cn.util";

interface IconBadgeProps {
  name: NavIconName;
  className?: string;
}

export function IconBadge({ name, className }: IconBadgeProps) {
  return (
    <span
      className={cn(
        "flex size-10 shrink-0 items-center justify-center rounded-full bg-white text-ink shadow-soft",
        className,
      )}
    >
      <NavIcon name={name} className="size-5" />
    </span>
  );
}
