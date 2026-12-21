import type { ReactNode } from "react";
import { cn } from "@/shared/utils/cn.util";

type PillTone = "accent" | "light" | "dark";

interface PillProps {
  tone?: PillTone;
  children: ReactNode;
  className?: string;
}

export function Pill({ tone = "light", children, className }: PillProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-semibold",
        TONE_CLASSES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

const TONE_CLASSES: Record<PillTone, string> = {
  accent: "bg-accent text-on-accent shadow-soft",
  light: "bg-white text-ink shadow-soft",
  dark: "bg-ink text-on-charcoal",
};
